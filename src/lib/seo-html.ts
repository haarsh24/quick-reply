// Per-page SEO tags. Used at build time (scripts/prerender.ts) and by the local dev server.
import { TOOL_ROUTES, findToolByPath, type ToolConfig } from './tools-routes.js';

export const CANONICAL_PROD_URL = 'https://www.replytoamessage.space';

const HOME_TITLE = 'Reply Bro – AI Text Reply & Conversation Starter Generator';
const HOME_DESC =
  'Get instant text replies from messages or chat screenshots, plus custom conversation starters and next moves for any scenario.';

function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function renderRouteHtml(html: string, tool: ToolConfig | null): string {
  const canonicalUrl = `${CANONICAL_PROD_URL}${tool ? tool.slug : '/'}`;
  const title = tool ? tool.seoTitle : HOME_TITLE;
  const description = tool ? tool.seoDescription : HOME_DESC;

  const setMeta = (source: string, attr: 'name' | 'property', key: string, value: string) =>
    source.replace(
      new RegExp(`<meta\\s+${attr}="${key}"[\\s\\S]*?/>`),
      () => `<meta ${attr}="${key}" content="${escapeHtml(value)}" />`,
    );

  let out = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(title)}</title>`);
  out = setMeta(out, 'name', 'description', description);
  out = setMeta(out, 'property', 'og:url', canonicalUrl);
  out = setMeta(out, 'property', 'og:title', title);
  out = setMeta(out, 'property', 'og:description', description);
  out = setMeta(out, 'name', 'twitter:title', title);
  out = setMeta(out, 'name', 'twitter:description', description);
  out = out.replace('</head>', () => `  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />\n  </head>`);

  const wrap = (inner: string) =>
    `<div id="root"><main style="max-width:760px;margin:0 auto;padding:24px;font-family:sans-serif;color:#fff;background:#121212;">${inner}</main></div>`;
  const links = (slugs: string[]) =>
    slugs
      .map((slug) => findToolByPath(slug))
      .filter((t): t is ToolConfig => Boolean(t))
      .map((t) => `<a href="${escapeHtml(t.slug)}">${escapeHtml(t.navLabel)}</a>`)
      .join(' · ');

  if (!tool) {
    return out.replace('<div id="root"></div>', () =>
      wrap(
        `<h1>Reply Bro – Smart Text Reply &amp; Conversation Starter Generator</h1><p>Paste a message, upload a chat screenshot, or describe any scenario to get 5 natural replies and conversation starters.</p><nav>${links(TOOL_ROUTES.map((t) => t.slug))}</nav>`,
      ),
    );
  }

  const faqJson = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: tool.faqs.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer },
    })),
  }).replace(/</g, '\\u003c');
  out = out.replace(
    /<script id="dynamic-route-faq-ld" type="application\/ld\+json">[\s\S]*?<\/script>/,
    () => `<script id="dynamic-route-faq-ld" type="application/ld+json">${faqJson}</script>`,
  );

  const samples = tool.sampleScripts
    .map((s) => `<li><strong>${escapeHtml(s.situation)}:</strong> ${escapeHtml(s.line)}</li>`)
    .join('');
  const faqs = tool.faqs.map((f) => `<dt>${escapeHtml(f.question)}</dt><dd>${escapeHtml(f.answer)}</dd>`).join('');

  return out.replace('<div id="root"></div>', () =>
    wrap(
      `<h1>${escapeHtml(tool.headline)}</h1><p>${escapeHtml(tool.subheadline)}</p><h2>Example Replies &amp; Openers</h2><ul>${samples}</ul><h2>Frequently Asked Questions</h2><dl>${faqs}</dl><nav>${links(tool.relatedSlugs)}</nav>`,
    ),
  );
}

export function renderSitemap(date: string): string {
  const urls = ['/', ...TOOL_ROUTES.map((t) => t.slug)]
    .map(
      (p, i) => `  <url>
    <loc>${CANONICAL_PROD_URL}${p}</loc>
    <lastmod>${date}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${i === 0 ? '1.0' : '0.9'}</priority>
  </url>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function renderRobots(): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${CANONICAL_PROD_URL}/sitemap.xml\n`;
}
