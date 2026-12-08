import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createDefaultDeps, handleGenerate } from './server/generate.js';
import { findToolByPath } from './src/lib/tools-routes.js';
import { CANONICAL_PROD_URL, renderRobots, renderRouteHtml, renderSitemap } from './src/lib/seo-html.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const deps = createDefaultDeps();

app.use(express.json({ limit: '5mb' }));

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

app.post('/api/generate-replies', async (req, res) => {
  const result = await handleGenerate(req.body, req.ip || 'local', deps);
  res.status(result.status).json(result.body);
});

app.get('/robots.txt', (_req, res) => {
  res.type('text/plain').send(renderRobots());
});

app.get('/sitemap.xml', (_req, res) => {
  res.type('application/xml').send(renderSitemap(new Date().toISOString().split('T')[0]));
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { extensions: ['html'] }));
    app.get('*', (_req, res) => {
      res.status(404).send('Not found');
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
        const html = renderRouteHtml(transformed, tool);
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
