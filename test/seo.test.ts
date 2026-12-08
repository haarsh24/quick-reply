import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderRouteHtml, renderSitemap } from '../src/lib/seo-html.js';
import { TOOL_ROUTES } from '../src/lib/tools-routes.js';

const template = readFileSync(new URL('../index.html', import.meta.url), 'utf-8');

test('each tool page gets its own title and canonical URL', () => {
  for (const tool of TOOL_ROUTES) {
    const html = renderRouteHtml(template, tool);
    assert.ok(html.includes(`<link rel="canonical" href="https://www.replytoamessage.space${tool.slug}" />`), tool.slug);
    assert.ok(html.includes(`<title>${tool.seoTitle.replace(/&/g, '&amp;')}</title>`), tool.slug);
  }
});

test('sitemap lists the home page and every tool page', () => {
  const xml = renderSitemap('2026-12-08');
  assert.equal((xml.match(/<loc>/g) || []).length, TOOL_ROUTES.length + 1);
});
