// Runs after `vite build`: writes one HTML file per tool page, plus robots.txt and sitemap.xml.
import { readFileSync, writeFileSync } from 'node:fs';
import { TOOL_ROUTES } from '../src/lib/tools-routes.js';
import { renderRobots, renderRouteHtml, renderSitemap } from '../src/lib/seo-html.js';

const dist = new URL('../dist/', import.meta.url);
const write = (name: string, content: string) => writeFileSync(new URL(name, dist), content);
const template = readFileSync(new URL('index.html', dist), 'utf-8');

write('index.html', renderRouteHtml(template, null));
for (const tool of TOOL_ROUTES) write(`${tool.slug.slice(1)}.html`, renderRouteHtml(template, tool));
write('sitemap.xml', renderSitemap(new Date().toISOString().split('T')[0]));
write('robots.txt', renderRobots());

console.log(`Prerendered ${TOOL_ROUTES.length} tool pages, sitemap.xml and robots.txt`);
