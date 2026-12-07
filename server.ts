import express from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';
import { generateMoodReplies } from './src/lib/moodreply-engine.js';
import { generateScenarioSuggestions, type ScenarioIntent } from './src/lib/scenario-engine.js';
import { createWorker } from 'tesseract.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '10mb' }));

// Singleton OCR worker promise for fast screenshot analysis
let ocrWorkerPromise: Promise<any> | null = null;
function getOcrWorker() {
  if (!ocrWorkerPromise) {
    ocrWorkerPromise = createWorker('eng').catch((err) => {
      ocrWorkerPromise = null;
      throw err;
    });
  }
  return ocrWorkerPromise;
}

async function extractTextFromScreenshot(base64Data: string): Promise<string> {
  try {
    const raw = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
    const buf = Buffer.from(raw, 'base64');
    if (buf.length < 50) return '';

    const worker = await getOcrWorker();
    const ocrPromise = worker.recognize(buf).then((res: any) => {
      const txt = (res?.data?.text || '').trim();
      return txt.replace(/\s+/g, ' ');
    });

    const timeoutPromise = new Promise<string>((_, reject) =>
      setTimeout(() => reject(new Error('OCR timeout')), 4000)
    );

    return await Promise.race([ocrPromise, timeoutPromise]);
  } catch {
    return '';
  }
}

const SYSTEM_PROMPT = `You are Reply Bro — an emotionally intelligent messaging strategist.

PRIME RULE: Always respond directly to the specific details in the user's message, screenshot, or described scenario. Mood = tone style only, never the subject.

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

OUTPUT RULES:
- Provide 5 distinct options ("replies") plus a 2-3 word tactical label for each option in "strategyLabels" (matching index 1:1, e.g. "Low-key opener", "Playful hook", "Direct invite").
- Keep each message natural and ready to copy-paste (1-4 words if Short Mode is requested, otherwise 1-2 sentences max).
- Provide a concise 1-sentence strategic read in "contextAnalysis".
- Never use chatbot filler like "let's circle back" or "standing by".`;

// Track API key operational status to avoid repetitive failures
let activeApiKey: string | null = null;
let isKeyOperational = false;
let lastKeyValidationTime = 0;

app.post('/api/generate-replies', async (req, res) => {
  const {
    message = '',
    tone = 'casual',
    isShort = false,
    imageData,
    mode = 'reply',
    intent = 'starter',
  } = req.body as {
    message?: string;
    tone?: string;
    isShort?: boolean;
    imageData?: { data: string; mimeType: string };
    mode?: 'reply' | 'scenario';
    intent?: ScenarioIntent;
  };

  if (!message.trim() && !imageData) {
    return res.status(400).json({ error: 'Message, scenario, or image required' });
  }

  let detectedText = '';
  if (imageData && imageData.data) {
    detectedText = await extractTextFromScreenshot(imageData.data);
  }

  const rawKey = (process.env.GEMINI_API_KEY || process.env.API_KEY || '').trim();

  if (rawKey !== activeApiKey) {
    activeApiKey = rawKey;
    isKeyOperational = false;
    lastKeyValidationTime = 0;
  }

  const shouldTryGemini = Boolean(
    rawKey &&
    rawKey.length > 20 &&
    (isKeyOperational || Date.now() - lastKeyValidationTime > 600000)
  );

  if (shouldTryGemini) {
    try {
      const ai = new GoogleGenAI({
        apiKey: rawKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const parts: any[] = [];
      if (imageData && imageData.data) {
        parts.push({
          inlineData: {
            data: imageData.data.includes(',') ? imageData.data.split(',')[1] : imageData.data,
            mimeType: imageData.mimeType || 'image/png',
          },
        });
      }

      let promptContext = '';
      if (mode === 'scenario') {
        const goalLabel = intent === 'starter'
          ? 'START A CONVERSATION (fresh opener / icebreaker)'
          : 'WHAT TO SEND NOW (best next message / follow-up move)';
        promptContext = `MODE: SCENARIO\nGOAL: ${goalLabel}\nSCENARIO DESCRIPTION: "${message.trim()}"${detectedText ? `\nSCREENSHOT CONTEXT: "${detectedText}"` : ''}`;
      } else {
        promptContext = message.trim()
          ? (detectedText ? `MODE: REPLY\nUSER NOTE: "${message.trim()}"\nDETECTED TEXT IN SCREENSHOT: "${detectedText}"` : `MODE: REPLY\nUSER INPUT: "${message.trim()}"`)
          : (detectedText ? `MODE: REPLY\nSCREENSHOT CONVERSATION: "${detectedText}"` : 'MODE: REPLY\nAnalyze the attached conversation screenshot and reply to the other person.');
      }

      parts.push({
        text: `${promptContext}\nMOOD: "${tone}"\nLENGTH: ${isShort ? '1-4 words per option' : '1-2 natural sentences per option'}\nGenerate 5 human-like options with matching 2-3 word strategyLabels.`,
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [{ role: 'user', parts }],
        config: {
          systemInstruction: SYSTEM_PROMPT,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              tone: { type: Type.STRING },
              contextAnalysis: { type: Type.STRING },
              replies: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              strategyLabels: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['tone', 'replies', 'contextAnalysis', 'strategyLabels'],
          },
        },
      });

      if (response.text) {
        const parsed = JSON.parse(response.text);
        isKeyOperational = true;
        return res.json({
          ...parsed,
          mode,
          detectedText: detectedText || undefined,
          engine: 'gemini-ai',
        });
      }
    } catch {
      isKeyOperational = false;
      lastKeyValidationTime = Date.now();
    }
  }

  if (mode === 'scenario') {
    const scenarioInput = message.trim() || detectedText || 'starting a new conversation';
    const scenarioOutput = generateScenarioSuggestions(scenarioInput, intent, tone, isShort);
    return res.json({
      ...scenarioOutput,
      detectedText: detectedText || undefined,
    });
  }

  const effectiveMessage = message.trim()
    ? message.trim()
    : (detectedText && detectedText.length > 2)
      ? detectedText
      : (imageData ? 'conversation screenshot' : 'hey');

  const localOutput = generateMoodReplies(effectiveMessage, tone, isShort, detectedText || undefined);
  return res.json({
    ...localOutput,
    mode: 'reply',
  });
});

const SEO_PATHS = [
  '/',
  '/screenshot-reply-generator',
  '/hinge-conversation-starters',
  '/how-to-reply-to-dry-texts',
  '/double-text-generator',
  '/polite-work-follow-up',
];

function getBaseUrl(req: express.Request): string {
  if (process.env.APP_URL) {
    return process.env.APP_URL.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000';
  return `${proto}://${host}`;
}

app.get('/robots.txt', (req, res) => {
  const baseUrl = getBaseUrl(req);
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\n\nSitemap: ${baseUrl}/sitemap.xml\n`
  );
});

app.get('/sitemap.xml', (req, res) => {
  const baseUrl = getBaseUrl(req);
  const today = new Date().toISOString().split('T')[0];
  const urls = SEO_PATHS.map(
    (p, i) => `  <url>
    <loc>${baseUrl}${p}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${i === 0 ? '1.0' : '0.9'}</priority>
  </url>`
  ).join('\n');

  res.type('application/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
  );
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
