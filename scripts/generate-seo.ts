import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { CATEGORIES } from '../src/data/categories';
import { getPrimaryUniqueTools, getToolBySlug, getToolsByCategory, TOOLS } from '../src/data/tools';
import {
  buildCategorySeo,
  buildToolSeo,
  OG_IMAGE_ALT,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_URL,
  OG_IMAGE_WIDTH,
  type RouteSeoData,
  SITE_NAME,
  SITE_URL,
  STATIC_PAGE_SEO,
  toAbsoluteUrl,
} from '../src/utils/seoConfig';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const DIST_DIR = path.join(ROOT, 'dist');

const modeArg = process.argv.slice(2);
const runSitemap = modeArg.length === 0 || modeArg.includes('--sitemap');
const runPrerender = modeArg.length === 0 || modeArg.includes('--prerender');

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function generateRobotsTxt(): void {
  const robots = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    '',
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    '',
  ].join('\n');
  fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  fs.writeFileSync(path.join(PUBLIC_DIR, 'robots.txt'), robots, 'utf8');
}

interface SitemapEntry {
  loc: string;
  priority: string;
  changefreq: 'weekly' | 'monthly';
}

function generateSitemapXml(): number {
  const today = new Date().toISOString().slice(0, 10);
  const primaryTools = getPrimaryUniqueTools();
  const flagship = new Set([
    'smart-data-cleaner',
    'shadow-remover',
    'urdu-text-to-speech',
    'english-text-to-speech',
    'image-compressor',
    'invoice-generator',
    'resume-builder',
    'passport-photo-maker',
  ]);

  const entries: SitemapEntry[] = [
    { loc: `${SITE_URL}/`, priority: '1.0', changefreq: 'weekly' },
    { loc: `${SITE_URL}/all-tools`, priority: '0.9', changefreq: 'weekly' },
    { loc: `${SITE_URL}/categories`, priority: '0.9', changefreq: 'weekly' },
    ...CATEGORIES.map((c) => ({
      loc: `${SITE_URL}/category/${c.slug}`,
      priority: '0.8',
      changefreq: 'weekly' as const,
    })),
    ...primaryTools.map((t) => ({
      loc: `${SITE_URL}/tools/${t.slug}`,
      priority: flagship.has(t.slug) ? '0.9' : '0.8',
      changefreq: 'monthly' as const,
    })),
    { loc: `${SITE_URL}/about`, priority: '0.6', changefreq: 'monthly' },
    { loc: `${SITE_URL}/contact`, priority: '0.6', changefreq: 'monthly' },
    { loc: `${SITE_URL}/faq`, priority: '0.6', changefreq: 'monthly' },
    { loc: `${SITE_URL}/privacy`, priority: '0.5', changefreq: 'monthly' },
    { loc: `${SITE_URL}/terms`, priority: '0.5', changefreq: 'monthly' },
    { loc: `${SITE_URL}/disclaimer`, priority: '0.5', changefreq: 'monthly' },
  ];

  // Ensure strictly unique URLs
  const seen = new Set<string>();
  const uniqueEntries = entries.filter((e) => {
    if (seen.has(e.loc)) return false;
    seen.add(e.loc);
    return true;
  });

  const xmlLines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...uniqueEntries.map(
      (e) =>
        `  <url><loc>${escapeXml(e.loc)}</loc><lastmod>${today}</lastmod><changefreq>${e.changefreq}</changefreq><priority>${e.priority}</priority></url>`,
    ),
    '</urlset>',
    '',
  ];

  fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  fs.writeFileSync(path.join(PUBLIC_DIR, 'sitemap.xml'), xmlLines.join('\n'), 'utf8');
  return uniqueEntries.length;
}

function buildSeoHeadTags(seo: RouteSeoData): string {
  const fullUrl = toAbsoluteUrl(seo.canonicalPath);
  const robots = seo.noindex ? 'noindex, nofollow' : 'index, follow';
  const tags = [
    `<title>${escapeHtml(seo.title)}</title>`,
    `<meta name="description" content="${escapeHtml(seo.description)}" />`,
    `<meta name="robots" content="${robots}" />`,
    `<link rel="canonical" href="${escapeHtml(fullUrl)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />`,
    `<meta property="og:url" content="${escapeHtml(fullUrl)}" />`,
    `<meta property="og:title" content="${escapeHtml(seo.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(seo.description)}" />`,
    `<meta property="og:image" content="${escapeHtml(OG_IMAGE_URL)}" />`,
    `<meta property="og:image:width" content="${OG_IMAGE_WIDTH}" />`,
    `<meta property="og:image:height" content="${OG_IMAGE_HEIGHT}" />`,
    `<meta property="og:image:alt" content="${escapeHtml(OG_IMAGE_ALT)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:url" content="${escapeHtml(fullUrl)}" />`,
    `<meta name="twitter:title" content="${escapeHtml(seo.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(seo.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(OG_IMAGE_URL)}" />`,
    `<meta name="twitter:image:alt" content="${escapeHtml(OG_IMAGE_ALT)}" />`,
  ];

  if (seo.jsonLd) {
    tags.push(
      `<script type="application/ld+json">${JSON.stringify(seo.jsonLd)}</script>`,
    );
  }
  return tags.join('\n    ');
}

function injectSeoIntoHtml(template: string, seo: RouteSeoData, bodyFallbackHtml?: string): string {
  // Strip existing SEO tags managed by buildSeoHeadTags so there are ZERO duplicate tags
  let html = template
    .replace(/<title>[\s\S]*?<\/title>/gi, '')
    .replace(/<meta\s+name="(?:description|robots|twitter:[^"]+)"[^>]*\/?>/gi, '')
    .replace(/<meta\s+property="og:[^"]+"[^>]*\/?>/gi, '')
    .replace(/<link\s+rel="canonical"[^>]*\/?>/gi, '')
    .replace(/<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, '');

  const headBlock = buildSeoHeadTags(seo);
  html = html.replace(/<\/head>/i, `    ${headBlock}\n  </head>`);

  if (bodyFallbackHtml) {
    html = html.replace('<div id="root"></div>', `<div id="root">${bodyFallbackHtml}</div>`);
  }

  return html;
}

function writeRouteHtml(template: string, relativeFile: string, seo: RouteSeoData, bodyFallbackHtml?: string): void {
  const outPath = path.join(DIST_DIR, relativeFile);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, injectSeoIntoHtml(template, seo, bodyFallbackHtml), 'utf8');
}

function prerenderDist(): { htmlFiles: number; titleMin: number; titleMax: number; descMin: number; descMax: number; duplicateTitles: number } {
  const indexHtmlPath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(indexHtmlPath)) {
    throw new Error('dist/index.html not found. Run vite build before --prerender.');
  }
  const template = fs.readFileSync(indexHtmlPath, 'utf8');

  let count = 0;
  let titleMin = 999;
  let titleMax = 0;
  let descMin = 999;
  let descMax = 0;
  const seenPrimaryTitles = new Map<string, string>();
  let duplicateTitles = 0;

  const trackStats = (label: string, seo: RouteSeoData, checkUnique = true) => {
    const tl = seo.title.length;
    const dl = seo.description.length;
    if (tl < titleMin) titleMin = tl;
    if (tl > titleMax) titleMax = tl;
    if (dl < descMin) descMin = dl;
    if (dl > descMax) descMax = dl;
    if (checkUnique) {
      if (seenPrimaryTitles.has(seo.title)) {
        duplicateTitles += 1;
        console.warn(`[SEO WARN] Duplicate title on ${label} & ${seenPrimaryTitles.get(seo.title)}: "${seo.title}"`);
      } else {
        seenPrimaryTitles.set(seo.title, label);
      }
    }
  };

  // 1. Static pages
  const staticRoutes = ['/', '/all-tools', '/categories', '/about', '/contact', '/faq', '/privacy', '/terms', '/disclaimer', '/admin'];
  for (const route of staticRoutes) {
    const seo = STATIC_PAGE_SEO[route];
    trackStats(route, seo);
    const outFile = route === '/' ? 'index.html' : `${route.slice(1)}/index.html`;
    writeRouteHtml(template, outFile, seo);
    count += 1;
  }

  // 2. Category pages
  for (const category of CATEGORIES) {
    const toolCount = getToolsByCategory(category.slug).length;
    const seo = buildCategorySeo(category, toolCount);
    trackStats(`/category/${category.slug}`, seo);
    writeRouteHtml(template, `category/${category.slug}/index.html`, seo);
    count += 1;
  }

  // 3. All tool pages (144 primary + 4 aliases pointing canonical to primary)
  for (const tool of TOOLS) {
    const seo = buildToolSeo(tool);
    const isAlias = Boolean(tool.canonicalSlug && tool.canonicalSlug !== tool.slug);
    trackStats(`/tools/${tool.slug}`, seo, !isAlias);
    writeRouteHtml(template, `tools/${tool.slug}/index.html`, seo);
    count += 1;
  }

  // 4. Dedicated top-level alias routes (canonical to /tools/<slug>)
  for (const shortcutSlug of ['smart-data-cleaner', 'shadow-remover']) {
    const tool = getToolBySlug(shortcutSlug);
    if (!tool) continue;
    const seo = buildToolSeo(tool);
    writeRouteHtml(template, `${shortcutSlug}/index.html`, seo);
    count += 1;
  }

  // 5. Real HTTP 404 page (served natively by Vercel & Express with status 404)
  const seo404 = STATIC_PAGE_SEO['/404'];
  const fallback404 = `<main style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:3rem 1rem;text-align:center;font-family:'Plus Jakarta Sans',system-ui,sans-serif;background:#090C10;color:#F3F6F9;"><div style="max-width:34rem;"><p style="font-family:monospace;font-size:0.875rem;font-weight:700;color:#10B981;margin:0 0 0.75rem;">404</p><h1 style="font-size:2.25rem;font-weight:800;margin:0 0 0.75rem;">Page Not Found</h1><p style="font-size:0.95rem;color:#94A3B8;line-height:1.6;margin:0 0 1.5rem;">We couldn’t find that page or tool on SmartTools PK.</p><a href="/" style="display:inline-block;background:#10B981;color:#052e16;font-weight:700;padding:0.7rem 1.4rem;border-radius:0.6rem;text-decoration:none;">Back to Home</a></div></main>`;
  writeRouteHtml(template, '404.html', seo404, fallback404);
  count += 1;

  return { htmlFiles: count, titleMin, titleMax, descMin, descMax, duplicateTitles };
}

if (runSitemap) {
  generateRobotsTxt();
  const totalUrls = generateSitemapXml();
  console.log(`[SEO] Generated public/robots.txt and public/sitemap.xml (${totalUrls} URLs) for ${SITE_URL}`);
}

if (runPrerender) {
  const stats = prerenderDist();
  console.log(
    `[SEO] Pre-rendered ${stats.htmlFiles} static HTML pages (titles: ${stats.titleMin}-${stats.titleMax} chars, descriptions: ${stats.descMin}-${stats.descMax} chars, duplicates: ${stats.duplicateTitles})`,
  );
}
