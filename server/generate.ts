// Shared by the Vercel function (api/generate-replies.ts) and the local dev server (server.ts).
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  MAX_IMAGE_BASE64_CHARS,
  MAX_MESSAGE_CHARS,
  TONES,
  type AppMode,
  type ScenarioIntent,
} from '../src/lib/gemini.js';

const MODEL = 'gemini-4-hydrogen';
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const FAILED = "Couldn't generate replies. Please try again.";

const SYSTEM_PROMPT = `You are Reply Bro — an emotionally intelligent messaging strategist.

PRIME RULE: Always respond directly to the specific details in the user's message, screenshot, or described scenario. Mood = tone style only, never the subject.
If the other person shares something serious (grief, illness, a breakup, job loss), every option must be kind and sincere whatever the mood. Never joke, roast, flirt or congratulate in that case.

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
- Provide a concise 1-sentence strategic read in "contextAnalysis".
- If a screenshot is attached, put the other person's key message from it in "detectedText".
- Never use chatbot filler like "let's circle back" or "standing by".`;

export interface ModelRequest {
  prompt: string;
  image?: { data: string; mimeType: string };
}

export interface GenerateDeps {
  apiKey: string | undefined;
  callModel: (request: ModelRequest) => Promise<string>;
  allow: (clientKey: string) => boolean;
  log: (message: string, error?: unknown) => void;
}

interface Result {
  status: number;
  body: any;
}

const fail = (status: number, error: string): Result => ({ status, body: { error } });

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

  try {
    const raw = await deps.callModel({
      prompt: context.join('\n'),
      image: image ? { data: image.data, mimeType: image.mimeType } : undefined,
    });
    const parsed = JSON.parse(raw);
    const replies: string[] = Array.isArray(parsed?.replies)
      ? parsed.replies.filter((r: unknown) => typeof r === 'string' && r.trim())
      : [];
    if (replies.length === 0) throw new Error('Model returned no replies');

    return {
      status: 200,
      body: {
        tone,
        mode,
        replies: replies.slice(0, 5),
        strategyLabels: Array.isArray(parsed.strategyLabels) ? parsed.strategyLabels.slice(0, 5) : [],
        contextAnalysis: typeof parsed.contextAnalysis === 'string' ? parsed.contextAnalysis : undefined,
        detectedText: image && typeof parsed.detectedText === 'string' ? parsed.detectedText : undefined,
        engine: 'gemini-ai',
      },
    };
  } catch (error) {
    deps.log('Reply generation failed', error);
    if ((error as { status?: number })?.status === 429) {
      return fail(429, "We're getting a lot of requests. Wait a minute and try again.");
    }
    return fail(502, FAILED);
  }
}

async function callGemini(apiKey: string, { prompt, image }: ModelRequest): Promise<string> {
  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 25_000 } });
  const parts: any[] = image ? [{ inlineData: image }] : [];
  parts.push({ text: prompt });

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [{ role: 'user', parts }],
    config: {
      systemInstruction: SYSTEM_PROMPT,
      // Short texting replies don't need deep reasoning; the default level is slow.
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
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
  return response.text ?? '';
}

export function createDefaultDeps(): GenerateDeps {
  const apiKey = (process.env.GEMINI_API_KEY || process.env.API_KEY || '').trim() || undefined;
  return {
    apiKey,
    callModel: (request) => callGemini(apiKey as string, request),
    allow: createRateLimiter(20, 60_000),
    // Log the error only, never the user's message or screenshot.
    log: (message, error) =>
      console.error(`[generate-replies] ${message}`, error instanceof Error ? error.message : (error ?? '')),
  };
}
