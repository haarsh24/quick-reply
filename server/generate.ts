// Shared by the Vercel function (api/generate-replies.ts) and the local dev server (server.ts).
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  MAX_IMAGE_BASE64_CHARS,
  MAX_MESSAGE_CHARS,
  TONES,
  type AppMode,
  type ScenarioIntent,
} from '../src/lib/gemini.js';

/**
 * Free-tier quotas are counted per model, so we try several models in order and
 * move on when one is rate limited, overloaded or too slow. Override the list
 * with the GEMINI_MODELS environment variable (comma separated).
 */
export const DEFAULT_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
];

export function parseModels(raw: string | undefined): string[] {
  const list = [...new Set((raw ?? '').split(',').map((m) => m.trim()).filter(Boolean))];
  return list.length ? list : DEFAULT_MODELS;
}

const TEXT_TIMEOUT_MS = 15_000;
const IMAGE_TIMEOUT_MS = 18_000;
const TOTAL_BUDGET_MS = 45_000;
const MIN_ATTEMPT_MS = 3_000;

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const FAILED = "Couldn't generate replies. Please try again.";
const BUSY = "We're getting a lot of requests. Wait a minute and try again.";
const REWORD = "Couldn't write replies for that message. Try rewording it or adding more detail.";

export const SYSTEM_PROMPT = `You are Reply Bro — an emotionally intelligent messaging strategist.

PRIME RULE: Always respond directly to the specific details in the user's message, screenshot, or described scenario. Mood = tone style only, never the subject.
If the other person shares something serious (grief, illness, a breakup, job loss), every option must be kind and sincere whatever the mood. Never joke, roast, flirt or congratulate in that case.
If anyone mentions wanting to die, hurting themselves or being in danger, every option must be caring and serious, never joke, and gently encourage reaching out to someone they trust or to local emergency or crisis services.

MODES:
1. REPLY MODE: The user received a message or attached a chat screenshot and needs 5 sharp, human replies reacting to the other person.
2. SCENARIO MODE ("starter" = starting a new convo/icebreaker; "next_move" = what to send right now given the situation): The user describes a real situation or relationship dynamic and needs 5 ready-to-send opening lines or next moves tailored to every detail they mentioned.

MOOD STYLES:
- casual: real texting energy, lowercase, zero effort.
- friendly: warm and genuine without overdoing exclamation marks.
- corporate: sharp, clear colleague. plain words, short sentences, no robotic filler.
- comfort: close friend who listens. soft, grounding, human.
- funny: clever timing, punchy line. never explain the joke.
- witty: dry, crisp, observant.
- flirty: playful and charming, light touch.
- rizz: smooth, effortless confidence, zero desperation.
- roast: specific playful teasing, never mean-spirited.

LANGUAGE: Reply in the same language and script as the other person (for example Hindi, or Hinglish in Latin script).

OUTPUT RULES:
- Provide 5 distinct options ("replies") plus a 2-3 word tactical label for each option in "strategyLabels" (matching index 1:1, e.g. "Low-key opener", "Playful hook", "Direct invite").
- Keep each message natural and ready to copy-paste (1-4 words if Short Mode is requested, otherwise 1-2 sentences max).
- Never use placeholders like [Name] or [Your Name]. Write the exact text to send, and leave out a greeting if you don't know the name.
- Do not number the options or wrap them in quotation marks.
- Provide a concise 1-sentence strategic read in "contextAnalysis".
- If a screenshot is attached, put the other person's key message from it in "detectedText".
- Never use chatbot filler like "let's circle back" or "standing by".`;

export interface ModelRequest {
  prompt: string;
  image?: { data: string; mimeType: string };
  model: string;
  timeoutMs: number;
}

type FailureKind = 'quota' | 'busy' | 'unavailable' | 'empty' | 'invalid';

export interface GenerateDeps {
  apiKey: string | undefined;
  callModel: (request: ModelRequest) => Promise<string>;
  allow: (clientKey: string) => boolean;
  log: (message: string, error?: unknown) => void;
  models?: string[];
  now?: () => number;
  /** Models to leave alone for a while after a failure. Kept per server instance. */
  cooldown?: Map<string, { until: number; kind: FailureKind }>;
}

interface Result {
  status: number;
  body: any;
}

const fail = (status: number, error: string): Result => ({ status, body: { error } });

class ModelOutputError extends Error {
  constructor(public kind: 'empty' | 'invalid', message: string) {
    super(message);
  }
}

/**
 * Best-effort, in-memory limit. Each serverless instance keeps its own counts,
 * so pair it with a Vercel Firewall rate limit rule for a hard cap.
 */
export function createRateLimiter(limit: number, windowMs: number, now: () => number = Date.now) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (key: string): boolean => {
    const t = now();
    if (hits.size > 5000) {
      for (const [k, v] of hits) if (t >= v.resetAt) hits.delete(k);
    }
    const entry = hits.get(key);
    if (!entry || t >= entry.resetAt) {
      hits.set(key, { count: 1, resetAt: t + windowMs });
      return true;
    }
    entry.count += 1;
    return entry.count <= limit;
  };
}

export function isThinkingConfigError(error: unknown): boolean {
  const e = error as { status?: number; message?: unknown };
  return e?.status === 400 && /thinking/i.test(String(e?.message ?? ''));
}

function classifyFailure(error: unknown): FailureKind {
  if (error instanceof ModelOutputError) return error.kind;
  const e = error as { status?: number; name?: string; message?: unknown };
  if (e?.status === 429) return 'quota';
  if ([400, 401, 403, 404].includes(e?.status as number)) return 'unavailable';
  return 'busy'; // 5xx, timeouts, network errors
}

/** How long to leave a model alone after it failed. */
function cooldownMs(kind: FailureKind, error: unknown): number {
  if (kind === 'quota') {
    const text = String((error as { message?: unknown })?.message ?? '');
    const m = /retry in ([\d.]+)\s*s/i.exec(text) || /"retryDelay":\s*"([\d.]+)s"/.exec(text);
    const seconds = m ? Math.ceil(Number(m[1])) : 60;
    return Math.min(Math.max(seconds, 5), 30 * 60) * 1000;
  }
  if (kind === 'busy') return 20_000;
  if (kind === 'unavailable') return 10 * 60_000;
  return 0;
}

function parseJsonLoose(raw: string): any {
  const text = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(text);
  const candidate = fenced ? fenced[1] : text;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) return JSON.parse(candidate.slice(start, end + 1));
    throw new Error('Model did not return JSON');
  }
}

function cleanReply(text: string): string {
  let t = text.trim().replace(/^(?:\d{1,2}\s*[.)]|[-*•])\s+/, '');
  for (const [open, close] of [['"', '"'], ['“', '”']]) {
    const inner = t.slice(1, -1);
    if (t.length >= 2 && t.startsWith(open) && t.endsWith(close) && !inner.includes(open) && !inner.includes(close)) {
      t = inner.trim();
      break;
    }
  }
  return t;
}

function readModelOutput(raw: string) {
  if (!raw || !raw.trim()) throw new ModelOutputError('empty', 'Model returned no text');
  let parsed: any;
  try {
    parsed = parseJsonLoose(raw);
  } catch (error) {
    throw new ModelOutputError('invalid', (error as Error).message);
  }
  const rawReplies: unknown[] = Array.isArray(parsed?.replies) ? parsed.replies : [];
  const rawLabels: unknown[] = Array.isArray(parsed?.strategyLabels) ? parsed.strategyLabels : [];
  // Pair each reply with its label before dropping blanks so the two stay lined up.
  const entries = rawReplies
    .map((reply, i) => ({
      reply: typeof reply === 'string' ? cleanReply(reply) : '',
      label: typeof rawLabels[i] === 'string' ? (rawLabels[i] as string).trim() : '',
    }))
    .filter((entry) => entry.reply)
    .slice(0, 5);
  if (entries.length === 0) throw new ModelOutputError('invalid', 'Model returned no replies');
  const labels = entries.map((entry) => entry.label);
  return {
    replies: entries.map((entry) => entry.reply),
    strategyLabels: labels.some(Boolean) ? labels : [],
    contextAnalysis: typeof parsed.contextAnalysis === 'string' ? parsed.contextAnalysis : undefined,
    detectedText: typeof parsed.detectedText === 'string' ? parsed.detectedText : undefined,
  };
}

export async function handleGenerate(input: unknown, clientKey: string, deps: GenerateDeps): Promise<Result> {
  if (!deps.allow(clientKey)) return fail(429, 'Too many requests. Wait a minute and try again.');

  const body = (input && typeof input === 'object' ? input : {}) as Record<string, any>;
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const image = body.imageData?.data ? body.imageData : undefined;

  if (!message && !image) return fail(400, 'Add a message, scenario or screenshot first.');
  if (message.length > MAX_MESSAGE_CHARS) {
    return fail(413, `That's too long. Keep it under ${MAX_MESSAGE_CHARS} characters.`);
  }
  if (image) {
    if (typeof image.data !== 'string' || !IMAGE_TYPES.includes(image.mimeType)) {
      return fail(400, 'Use a PNG, JPG or WebP screenshot.');
    }
    if (image.data.length > MAX_IMAGE_BASE64_CHARS) {
      return fail(413, 'That screenshot is too large. Crop it and try again.');
    }
  }
  if (!deps.apiKey) {
    deps.log('GEMINI_API_KEY is not set');
    return fail(503, "AI replies aren't available right now. Please try again later.");
  }

  const tone = TONES.some((t) => t.id === body.tone) ? (body.tone as string) : 'casual';
  const mode: AppMode = body.mode === 'scenario' ? 'scenario' : 'reply';
  const intent: ScenarioIntent = body.intent === 'next_move' ? 'next_move' : 'starter';
  const exclude: string[] = Array.isArray(body.exclude)
    ? body.exclude
        .filter((line: unknown): line is string => typeof line === 'string')
        .slice(0, 10)
        .map((line: string) => line.slice(0, 300))
    : [];

  const context: string[] = [];
  if (mode === 'scenario') {
    context.push(
      'MODE: SCENARIO',
      `GOAL: ${intent === 'starter' ? 'START A CONVERSATION (fresh opener / icebreaker)' : 'WHAT TO SEND NOW (best next message / follow-up move)'}`,
    );
    if (message) context.push(`SCENARIO DESCRIPTION: "${message}"`);
  } else {
    context.push('MODE: REPLY');
    if (message) context.push(`${image ? 'USER NOTE' : 'USER INPUT'}: "${message}"`);
  }
  if (image) context.push('A chat screenshot is attached. Read it and respond to the other person.');
  context.push(
    `MOOD: "${tone}"`,
    `LENGTH: ${body.isShort === true ? '1-4 words per option' : '1-2 natural sentences per option'}`,
    'Generate 5 human-like options with matching 2-3 word strategyLabels.',
  );
  if (exclude.length) {
    context.push(`The user already saw these and wants clearly different ones:\n- ${exclude.join('\n- ')}`);
  }
  const prompt = context.join('\n');

  const now = deps.now ?? Date.now;
  const models = deps.models?.length ? deps.models : DEFAULT_MODELS;
  const cooldown = (deps.cooldown ??= new Map());
  const startedAt = now();
  const perAttempt = image ? IMAGE_TIMEOUT_MS : TEXT_TIMEOUT_MS;

  // Try models that are not cooling down first. A cooldown after an overload is only a hint,
  // so if every ready model fails, retry the recently overloaded ones (soonest to recover first)
  // before giving up. Models that are out of quota or unavailable are left alone.
  const ready = models.filter((m) => (cooldown.get(m)?.until ?? 0) <= startedAt);
  const cooling = models
    .filter((m) => !ready.includes(m))
    .sort((a, b) => (cooldown.get(a)?.until ?? 0) - (cooldown.get(b)?.until ?? 0));
  const lastResort = cooling.filter((m) => cooldown.get(m)?.kind === 'busy');
  const order = ready.length || lastResort.length ? [...ready, ...lastResort] : [cooling[0]];

  const failures: FailureKind[] = [];
  for (const model of order) {
    const remaining = TOTAL_BUDGET_MS - (now() - startedAt);
    if (failures.length > 0 && remaining < MIN_ATTEMPT_MS) break;
    const timeoutMs = Math.max(MIN_ATTEMPT_MS, Math.min(perAttempt, remaining));
    try {
      const raw = await deps.callModel({
        prompt,
        image: image ? { data: image.data, mimeType: image.mimeType } : undefined,
        model,
        timeoutMs,
      });
      const out = readModelOutput(raw);
      cooldown.delete(model);
      return {
        status: 200,
        body: {
          tone,
          mode,
          replies: out.replies,
          strategyLabels: out.strategyLabels,
          contextAnalysis: out.contextAnalysis,
          detectedText: image ? out.detectedText : undefined,
          engine: 'gemini-ai',
        },
      };
    } catch (error) {
      const kind = classifyFailure(error);
      failures.push(kind);
      deps.log(`Reply generation failed (${model}, ${kind})`, error);
      const wait = cooldownMs(kind, error);
      if (wait) cooldown.set(model, { until: now() + wait, kind });
    }
  }

  if (failures.length && failures.every((k) => k === 'empty')) return fail(422, REWORD);
  if (failures.length && failures.every((k) => k === 'quota')) return fail(429, BUSY);
  return fail(502, FAILED);
}

async function callGemini(apiKey: string, { prompt, image, model, timeoutMs }: ModelRequest): Promise<string> {
  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: timeoutMs } });
  const parts: any[] = image ? [{ inlineData: image }] : [];
  parts.push({ text: prompt });

  const run = (withThinking: boolean) =>
    ai.models.generateContent({
      model,
      contents: [{ role: 'user', parts }],
      config: {
        systemInstruction: SYSTEM_PROMPT,
        // Short texting replies don't need deep reasoning; the default level is slow.
        // Some models reject this setting, so the call is retried without it.
        ...(withThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            contextAnalysis: { type: Type.STRING },
            detectedText: { type: Type.STRING },
            replies: { type: Type.ARRAY, items: { type: Type.STRING } },
            strategyLabels: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['replies', 'contextAnalysis', 'strategyLabels'],
        },
      },
    });

  let response;
  try {
    response = await run(true);
  } catch (error) {
    if (!isThinkingConfigError(error)) throw error;
    response = await run(false);
  }
  return response.text ?? '';
}

export function createDefaultDeps(): GenerateDeps {
  const apiKey = (process.env.GEMINI_API_KEY || process.env.API_KEY || '').trim() || undefined;
  return {
    apiKey,
    models: parseModels(process.env.GEMINI_MODELS),
    callModel: (request) => callGemini(apiKey as string, request),
    allow: createRateLimiter(20, 60_000),
    cooldown: new Map(),
    // Log the error only, never the user's message or screenshot.
    log: (message, error) =>
      console.error(`[generate-replies] ${message}`, error instanceof Error ? error.message : (error ?? '')),
  };
}
