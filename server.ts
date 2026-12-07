import express from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { generateMoodReplies } from './src/lib/moodreply-engine.js';
import { generateScenarioSuggestions, type ScenarioIntent } from './src/lib/scenario-engine.js';
import { TOOL_ROUTES, findToolByPath, type ToolConfig } from './src/lib/tools-routes.js';
import { createWorker } from 'tesseract.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const CANONICAL_PROD_URL = 'https://www.replytoamessage.space';

app.use(express.json({ limit: '10mb' }));

// Redirect bare apex replytoamessage.space -> https://www.replytoamessage.space (301)
app.use((req, res, next) => {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(':')[0]
    .toLowerCase();
  if (host === 'replytoamessage.space') {
    return res.redirect(301, `${CANONICAL_PROD_URL}${req.originalUrl}`);
  }
  next();
});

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

const SEO_PATHS = ['/', ...TOOL_ROUTES.map((t) => t.slug)];

function getBaseUrl(req: express.Request): string {
  const reqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
  if (reqHost.includes('replytoamessage.space')) {
    return CANONICAL_PROD_URL;
  }
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    return process.env.APP_URL.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000';
  return `${proto}://${host}`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function injectRouteSeoHtml(html: string, req: express.Request, tool: ToolConfig | null): string {
  const baseUrl = getBaseUrl(req);
  const canonicalUrl = `${baseUrl}${tool ? tool.slug : '/'}`;
  const ogImageUrl = `${baseUrl}/og-card.png`;

  const title = tool
    ? tool.seoTitle
    : 'Reply Bro – AI Text Reply & Conversation Starter Generator';
  const description = tool
    ? tool.seoDescription
    : 'Get instant text replies from messages or chat screenshots, plus custom conversation starters and next moves for any scenario.';

  let out = html;
  out = out.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`);
  out = out.replace(
    /<meta\s+name="description"[\s\S]*?\/>/,
    `<meta name="description" content="${escapeHtml(description)}" />`
  );
  out = out.replace(
    /<meta\s+property="og:url"[\s\S]*?\/>/,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`
  );
  out = out.replace(
    /<meta\s+property="og:title"[\s\S]*?\/>/,
    `<meta property="og:title" content="${escapeHtml(title)}" />`
  );
  out = out.replace(
    /<meta\s+property="og:description"[\s\S]*?\/>/,
    `<meta property="og:description" content="${escapeHtml(description)}" />`
  );
  out = out.replace(
    /<meta\s+property="og:image"[\s\S]*?\/>/,
    `<meta property="og:image" content="${escapeHtml(ogImageUrl)}" />`
  );
  out = out.replace(
    /<meta\s+name="twitter:title"[\s\S]*?\/>/,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`
  );
  out = out.replace(
    /<meta\s+name="twitter:description"[\s\S]*?\/>/,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`
  );
  out = out.replace(
    /<meta\s+name="twitter:image"[\s\S]*?\/>/,
    `<meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />`
  );

  // Inject dynamic canonical link right before </head>
  out = out.replace(
    '</head>',
    `  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />\n  </head>`
  );

  // Update WebApplication url to match active domain
  out = out.replace(
    /"url": "https:\/\/www\.replytoamessage\.space\/"/,
    `"url": "${escapeHtml(`${baseUrl}/`)}"`
  );

  if (tool && tool.faqs.length > 0) {
    const faqJson = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: tool.faqs.map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: f.answer,
        },
      })),
    });

    out = out.replace(
      /<script id="dynamic-route-faq-ld" type="application\/ld\+json">[\s\S]*?<\/script>/,
      `<script id="dynamic-route-faq-ld" type="application/ld+json">${faqJson}</script>`
    );

    const sampleItems = tool.sampleScripts
      .map((s) => `<li><strong>${escapeHtml(s.situation)}:</strong> ${escapeHtml(s.line)}</li>`)
      .join('');
    const faqItems = tool.faqs
      .map((f) => `<dt>${escapeHtml(f.question)}</dt><dd>${escapeHtml(f.answer)}</dd>`)
      .join('');
    const relatedLinks = tool.relatedSlugs
      .map((slug) => {
        const rel = findToolByPath(slug);
        return rel ? `<a href="${escapeHtml(rel.slug)}">${escapeHtml(rel.navLabel)}</a>` : '';
      })
      .filter(Boolean)
      .join(' · ');

    const ssrFallback = `<div id="root"><main style="max-width:760px;margin:0 auto;padding:24px;font-family:sans-serif;color:#fff;background:#121212;"><h1>${escapeHtml(tool.headline)}</h1><p>${escapeHtml(tool.subheadline)}</p><h2>Example Replies &amp; Openers</h2><ul>${sampleItems}</ul><h2>Frequently Asked Questions</h2><dl>${faqItems}</dl><nav>${relatedLinks}</nav></main></div>`;
    out = out.replace('<div id="root"></div>', ssrFallback);
  } else {
    const homeNav = TOOL_ROUTES.map(
      (t) => `<a href="${escapeHtml(t.slug)}">${escapeHtml(t.navLabel)}</a>`
    ).join(' · ');
    const homeSsr = `<div id="root"><main style="max-width:760px;margin:0 auto;padding:24px;font-family:sans-serif;color:#fff;background:#121212;"><h1>Reply Bro – Smart Text Reply &amp; Conversation Starter Generator</h1><p>Paste a message, upload a chat screenshot, or describe any scenario to get 5 natural replies and conversation starters.</p><nav>${homeNav}</nav></main></div>`;
    out = out.replace('<div id="root"></div>', homeSsr);
  }

  return out;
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
    const distDir = path.resolve(__dirname, 'dist');
    const prodTemplate = fs.readFileSync(path.join(distDir, 'index.html'), 'utf-8');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req, res) => {
      const tool = findToolByPath(req.path);
      const html = injectRouteSeoHtml(prodTemplate, req, tool);
      res.status(200).set({ 'Content-Type': 'text/html' }).send(html);
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    app.use(async (req, res, next) => {
      if (req.method !== 'GET') return next();
      const reqPath = req.path;
      const tool = findToolByPath(reqPath);
      const isHtmlRoute = reqPath === '/' || Boolean(tool);
      if (!isHtmlRoute) return next();

      try {
        const rawTemplate = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const html = injectRouteSeoHtml(transformed, req, tool);
        return res.status(200).set({ 'Content-Type': 'text/html' }).send(html);
      } catch (e) {
        return next(e);
      }
    });

    app.use(vite.middlewares);
  }

  app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
