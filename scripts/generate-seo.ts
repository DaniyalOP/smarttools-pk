import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { CATEGORIES, getCategoryBySlug } from '../src/data/categories';
import { HOMEPAGE_FAQS } from '../src/data/faqs';
import { getPrimaryUniqueTools, getToolBySlug, getToolsByCategory, TOOLS } from '../src/data/tools';
import type { CategoryDefinition, ToolDefinition } from '../src/types/tool';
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
import { buildToolSeoContent, getRelatedToolsForTool } from '../src/utils/toolContent';
import { getToolUrduContent } from '../src/utils/toolUrduContent';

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

// --- Static Semantic HTML Shell Helpers (visible BEFORE JavaScript loads) ---

function wrapPageShell(innerHtml: string): string {
  const navLinks = [
    `<a href="/" class="font-bold text-emerald-600 dark:text-emerald-400">${SITE_NAME}</a>`,
    `<a href="/all-tools" class="hover:underline">All Tools</a>`,
    `<a href="/categories" class="hover:underline">Categories</a>`,
    `<a href="/category/finance" class="hover:underline">Finance</a>`,
    `<a href="/about" class="hover:underline">About</a>`,
    `<a href="/faq" class="hover:underline">FAQ</a>`,
    `<a href="/contact" class="hover:underline">Contact</a>`,
  ].join('');

  const footerLinks = [
    `<a href="/about" class="hover:underline">About</a>`,
    `<a href="/contact" class="hover:underline">Contact</a>`,
    `<a href="/faq" class="hover:underline">FAQ</a>`,
    `<a href="/privacy" class="hover:underline">Privacy</a>`,
    `<a href="/terms" class="hover:underline">Terms</a>`,
    `<a href="/disclaimer" class="hover:underline">Disclaimer</a>`,
  ].join(' · ');

  return [
    `<header class="border-b border-slate-200 dark:border-[#1B263B] px-4 py-3">`,
    `<nav aria-label="Main navigation" class="mx-auto max-w-6xl flex flex-wrap items-center gap-4 text-sm">${navLinks}</nav>`,
    `</header>`,
    `<main class="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-8">${innerHtml}</main>`,
    `<footer class="border-t border-slate-200 dark:border-[#1B263B] px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">`,
    `<p>${footerLinks}</p>`,
    `<p class="mt-2">© ${new Date().getFullYear()} ${SITE_NAME}. Free, fast, privacy-first online tools.</p>`,
    `</footer>`,
  ].join('');
}

function renderHomeBody(): string {
  const primaryTools = getPrimaryUniqueTools();
  const popular = primaryTools.filter((t) => t.popular).slice(0, 12);
  const catCards = CATEGORIES.map(
    (c) =>
      `<li><a href="/category/${escapeHtml(c.slug)}" class="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline">${escapeHtml(c.name)}</a> — ${escapeHtml(c.description)}</li>`,
  ).join('');
  const popCards = popular
    .map(
      (t) =>
        `<li><a href="/tools/${escapeHtml(t.slug)}" class="font-semibold hover:underline">${escapeHtml(t.name)}</a> — ${escapeHtml(t.shortDescription)}</li>`,
    )
    .join('');

  return wrapPageShell(
    `<section class="space-y-4">
      <h1 class="text-3xl sm:text-5xl font-extrabold tracking-tight">SmartTools PK – ${primaryTools.length} Free Online Tools in One Place</h1>
      <p class="max-w-3xl text-base text-slate-600 dark:text-slate-300 leading-relaxed">${escapeHtml(STATIC_PAGE_SEO['/'].description)}</p>
      <p><a href="/all-tools" class="inline-block rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white">Explore All ${primaryTools.length} Tools</a></p>
    </section>
    <section class="space-y-3">
      <h2 class="text-2xl font-bold">Popular Online Tools</h2>
      <ul class="grid gap-2 sm:grid-cols-2 text-sm text-slate-600 dark:text-slate-300">${popCards}</ul>
    </section>
    <section class="space-y-3">
      <h2 class="text-2xl font-bold">Browse ${CATEGORIES.length} Tool Categories</h2>
      <ul class="grid gap-2 sm:grid-cols-2 text-sm text-slate-600 dark:text-slate-300">${catCards}</ul>
    </section>`,
  );
}

function renderAllToolsBody(): string {
  const primaryTools = getPrimaryUniqueTools();
  const listHtml = primaryTools
    .map(
      (t) =>
        `<li><a href="/tools/${escapeHtml(t.slug)}" class="font-semibold hover:underline">${escapeHtml(t.name)}</a> — ${escapeHtml(t.shortDescription)}</li>`,
    )
    .join('');

  return wrapPageShell(
    `<section class="space-y-3">
      <h1 class="text-3xl sm:text-4xl font-extrabold">All ${primaryTools.length} Free Online Tools</h1>
      <p class="max-w-3xl text-sm text-slate-600 dark:text-slate-300 leading-relaxed">${escapeHtml(STATIC_PAGE_SEO['/all-tools'].description)}</p>
    </section>
    <ul class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-sm text-slate-600 dark:text-slate-300">${listHtml}</ul>`,
  );
}

function renderCategoriesBody(): string {
  const items = CATEGORIES.map((c) => {
    const count = getToolsByCategory(c.slug).filter((t) => !t.canonicalSlug).length;
    return `<li><a href="/category/${escapeHtml(c.slug)}" class="text-lg font-bold text-emerald-600 dark:text-emerald-400 hover:underline">${escapeHtml(c.name)} (${count} tools)</a><p class="text-sm text-slate-600 dark:text-slate-400">${escapeHtml(c.description)}</p></li>`;
  }).join('');

  return wrapPageShell(
    `<section class="space-y-3">
      <h1 class="text-3xl sm:text-4xl font-extrabold">Browse ${CATEGORIES.length} Tool Categories</h1>
      <p class="max-w-3xl text-sm text-slate-600 dark:text-slate-300 leading-relaxed">${escapeHtml(STATIC_PAGE_SEO['/categories'].description)}</p>
    </section>
    <ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">${items}</ul>`,
  );
}

function renderCategoryBody(category: CategoryDefinition): string {
  const tools = getToolsByCategory(category.slug).filter((t) => !t.canonicalSlug);
  const items = tools
    .map(
      (t) =>
        `<li><a href="/tools/${escapeHtml(t.slug)}" class="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline">${escapeHtml(t.name)}</a><p class="text-xs text-slate-600 dark:text-slate-400">${escapeHtml(t.shortDescription)}</p></li>`,
    )
    .join('');

  return wrapPageShell(
    `<nav aria-label="Breadcrumb" class="text-xs text-slate-500"><a href="/">Home</a> &gt; <a href="/categories">Categories</a> &gt; <span>${escapeHtml(category.name)}</span></nav>
    <header class="space-y-2">
      <h1 class="text-3xl sm:text-4xl font-extrabold">${escapeHtml(category.name)}</h1>
      <p class="max-w-3xl text-sm text-slate-600 dark:text-slate-300 leading-relaxed">${escapeHtml(category.description)}</p>
    </header>
    <ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">${items}</ul>`,
  );
}

function renderToolBody(tool: ToolDefinition): string {
  const category = getCategoryBySlug(tool.category);
  const content = buildToolSeoContent(tool);
  const urduContent = getToolUrduContent(tool.canonicalSlug || tool.slug);
  const related = getRelatedToolsForTool(tool, 4);

  const stepsHtml = content.steps.map((step) => `<li>${escapeHtml(step)}</li>`).join('');
  const faqsHtml = content.faqs
    .map(
      (faq) =>
        `<div class="space-y-1"><h3 class="text-sm font-semibold">${escapeHtml(faq.question)}</h3><p class="text-sm text-slate-600 dark:text-slate-400">${escapeHtml(faq.answer)}</p></div>`,
    )
    .join('');

  const urduHtml = urduContent
    ? `<article lang="ur" dir="rtl" class="space-y-6 rounded-2xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/80 dark:bg-[#0D1424]/80 p-5 sm:p-7 text-right">
      <h2 class="text-xl sm:text-2xl font-bold leading-relaxed">${escapeHtml(urduContent.heading)}</h2>
      <section class="space-y-2">
        <h3 class="text-lg font-bold leading-relaxed">${escapeHtml(urduContent.whatIsHeading)}</h3>
        <p class="text-sm sm:text-[15px] text-slate-700 dark:text-slate-300 leading-loose">${escapeHtml(urduContent.whatIsParagraph)}</p>
      </section>
      <section class="space-y-2">
        <h3 class="text-lg font-bold leading-relaxed">${escapeHtml(urduContent.howToHeading)}</h3>
        <ol class="list-decimal list-inside space-y-2 text-sm sm:text-[15px] text-slate-700 dark:text-slate-300 leading-loose">${urduContent.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol>
      </section>
      <section class="space-y-4">
        <h3 class="text-lg font-bold leading-relaxed">${escapeHtml(urduContent.faqsHeading)}</h3>
        <div class="space-y-4">${urduContent.faqs
          .map(
            (faq) =>
              `<div class="space-y-1"><h4 class="text-sm sm:text-[15px] font-semibold leading-relaxed">${escapeHtml(faq.question)}</h4><p class="text-sm sm:text-[15px] text-slate-600 dark:text-slate-300 leading-loose">${escapeHtml(faq.answer)}</p></div>`,
          )
          .join('')}</div>
      </section>
    </article>`
    : '';

  const relatedHtml = related
    .map(
      (t) =>
        `<li><a href="/tools/${escapeHtml(t.slug)}" class="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline">${escapeHtml(t.name)}</a> — ${escapeHtml(t.shortDescription)}</li>`,
    )
    .join('');

  const crumbCategory = category
    ? `<a href="/category/${escapeHtml(category.slug)}" class="hover:underline">${escapeHtml(category.name)}</a> &gt; `
    : '';

  return wrapPageShell(
    `<nav aria-label="Breadcrumb" class="text-xs text-slate-500"><a href="/">Home</a> &gt; <a href="/all-tools">All Tools</a> &gt; ${crumbCategory}<span>${escapeHtml(tool.name)}</span></nav>
    <header class="space-y-2">
      <h1 class="text-2xl sm:text-4xl font-extrabold tracking-tight">${escapeHtml(tool.name)}</h1>
      <p class="max-w-3xl text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">${escapeHtml(tool.shortDescription)}</p>
    </header>
    <article class="space-y-8 border-t border-slate-200 dark:border-[#1B263B] pt-8">
      <section class="space-y-2">
        <h2 class="text-xl font-bold">${escapeHtml(content.whatIsHeading)}</h2>
        <p class="max-w-3xl text-sm text-slate-600 dark:text-slate-300 leading-relaxed">${escapeHtml(content.whatIsParagraph)}</p>
      </section>
      <section class="space-y-2">
        <h2 class="text-xl font-bold">${escapeHtml(content.howToHeading)}</h2>
        <ol class="list-decimal list-inside space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">${stepsHtml}</ol>
      </section>
      <section class="space-y-4">
        <h2 class="text-xl font-bold">Frequently Asked Questions</h2>
        <div class="space-y-4">${faqsHtml}</div>
      </section>
    </article>
    ${urduHtml}
    <section class="space-y-3 border-t border-slate-200 dark:border-[#1B263B] pt-8">
      <h2 class="text-xl font-bold">Related Tools</h2>
      <ul class="grid gap-2 sm:grid-cols-2 text-sm text-slate-600 dark:text-slate-300">${relatedHtml}</ul>
    </section>`,
  );
}

function renderStaticBody(route: string): string {
  const seo = STATIC_PAGE_SEO[route];
  if (route === '/faq') {
    const faqHtml = HOMEPAGE_FAQS.map(
      (f) =>
        `<div class="space-y-1"><h2 class="text-base font-bold">${escapeHtml(f.question)}</h2><p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">${escapeHtml(f.answer)}</p></div>`,
    ).join('');
    return wrapPageShell(
      `<h1 class="text-3xl sm:text-4xl font-extrabold">Frequently Asked Questions</h1>
      <p class="max-w-3xl text-sm text-slate-600 dark:text-slate-300">${escapeHtml(seo.description)}</p>
      <div class="space-y-5">${faqHtml}</div>`,
    );
  }

  const headings: Record<string, string> = {
    '/about': 'About SmartTools PK',
    '/contact': 'Contact SmartTools PK',
    '/privacy': 'Privacy Policy',
    '/terms': 'Terms of Service',
    '/disclaimer': 'Disclaimer',
    '/admin': 'Admin Dashboard',
  };
  const h1 = headings[route] || SITE_NAME;
  return wrapPageShell(
    `<section class="space-y-3">
      <h1 class="text-3xl sm:text-4xl font-extrabold">${escapeHtml(h1)}</h1>
      <p class="max-w-3xl text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">${escapeHtml(seo.description)}</p>
      <p><a href="/" class="text-sm font-semibold text-emerald-600 dark:text-emerald-400 hover:underline">Back to Home</a> · <a href="/all-tools" class="text-sm font-semibold text-emerald-600 dark:text-emerald-400 hover:underline">Browse All Tools</a></p>
    </section>`,
  );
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
    tags.push(`<script type="application/ld+json">${JSON.stringify(seo.jsonLd)}</script>`);
  }
  return tags.join('\n    ');
}

function injectSeoIntoHtml(template: string, seo: RouteSeoData, bodyHtml: string): string {
  let html = template
    .replace(/<title>[\s\S]*?<\/title>/gi, '')
    .replace(/<meta\s+name="(?:description|robots|twitter:[^"]+)"[^>]*\/?>/gi, '')
    .replace(/<meta\s+property="og:[^"]+"[^>]*\/?>/gi, '')
    .replace(/<link\s+rel="canonical"[^>]*\/?>/gi, '')
    .replace(/<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, '');

  const headBlock = buildSeoHeadTags(seo);
  html = html.replace(/<\/head>/i, `    ${headBlock}\n  </head>`);
  html = html.replace('<div id="root"></div>', `<div id="root">${bodyHtml}</div>`);
  return html;
}

function writeRouteHtml(template: string, relativeFile: string, seo: RouteSeoData, bodyHtml: string): void {
  const outPath = path.join(DIST_DIR, relativeFile);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, injectSeoIntoHtml(template, seo, bodyHtml), 'utf8');
}

function prerenderDist(): {
  htmlFiles: number;
  titleMin: number;
  titleMax: number;
  descMin: number;
  descMax: number;
  duplicateTitles: number;
  duplicateWordTitles: number;
  minToolWords: number;
} {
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
  let duplicateWordTitles = 0;
  let minToolWords = 9999;
  const seenPrimaryTitles = new Map<string, string>();
  let duplicateTitles = 0;

  const trackStats = (label: string, seo: RouteSeoData, checkUnique = true) => {
    const tl = seo.title.length;
    const dl = seo.description.length;
    if (tl < titleMin) titleMin = tl;
    if (tl > titleMax) titleMax = tl;
    if (dl < descMin) descMin = dl;
    if (dl > descMax) descMax = dl;
    const base = seo.title.split('|')[0].toLowerCase();
    const tokens = base.match(/\b(online|free|utilities|utility)\b/g) || [];
    const seen = new Set<string>();
    for (const tk of tokens) {
      if (seen.has(tk)) {
        duplicateWordTitles += 1;
        console.warn(`[SEO WARN] Repeated word "${tk}" in ${label}: "${seo.title}"`);
        break;
      }
      seen.add(tk);
    }
    if (checkUnique) {
      if (seenPrimaryTitles.has(seo.title)) {
        duplicateTitles += 1;
        console.warn(`[SEO WARN] Duplicate title on ${label} & ${seenPrimaryTitles.get(seo.title)}: "${seo.title}"`);
      } else {
        seenPrimaryTitles.set(seo.title, label);
      }
    }
  };

  // 1. Static pages (with full visible semantic HTML)
  writeRouteHtml(template, 'index.html', STATIC_PAGE_SEO['/'], renderHomeBody());
  trackStats('/', STATIC_PAGE_SEO['/']);
  count += 1;

  writeRouteHtml(template, 'all-tools/index.html', STATIC_PAGE_SEO['/all-tools'], renderAllToolsBody());
  trackStats('/all-tools', STATIC_PAGE_SEO['/all-tools']);
  count += 1;

  writeRouteHtml(template, 'categories/index.html', STATIC_PAGE_SEO['/categories'], renderCategoriesBody());
  trackStats('/categories', STATIC_PAGE_SEO['/categories']);
  count += 1;

  for (const route of ['/about', '/contact', '/faq', '/privacy', '/terms', '/disclaimer', '/admin']) {
    const seo = STATIC_PAGE_SEO[route];
    trackStats(route, seo);
    writeRouteHtml(template, `${route.slice(1)}/index.html`, seo, renderStaticBody(route));
    count += 1;
  }

  // 2. Category pages
  for (const category of CATEGORIES) {
    const toolCount = getToolsByCategory(category.slug).filter((t) => !t.canonicalSlug).length;
    const seo = buildCategorySeo(category, toolCount);
    trackStats(`/category/${category.slug}`, seo);
    writeRouteHtml(template, `category/${category.slug}/index.html`, seo, renderCategoryBody(category));
    count += 1;
  }

  // 3. All tool pages (148 primary + 4 aliases pointing canonical to primary)
  for (const tool of TOOLS) {
    const seo = buildToolSeo(tool);
    const content = buildToolSeoContent(tool);
    if (content.wordCount < minToolWords) minToolWords = content.wordCount;
    const isAlias = Boolean(tool.canonicalSlug && tool.canonicalSlug !== tool.slug);
    trackStats(`/tools/${tool.slug}`, seo, !isAlias);
    writeRouteHtml(template, `tools/${tool.slug}/index.html`, seo, renderToolBody(tool));
    count += 1;
  }

  // 4. Dedicated top-level alias routes (canonical to /tools/<slug>)
  for (const shortcutSlug of ['smart-data-cleaner', 'shadow-remover']) {
    const tool = getToolBySlug(shortcutSlug);
    if (!tool) continue;
    const seo = buildToolSeo(tool);
    writeRouteHtml(template, `${shortcutSlug}/index.html`, seo, renderToolBody(tool));
    count += 1;
  }

  // 5. Real HTTP 404 page
  const seo404 = STATIC_PAGE_SEO['/404'];
  const fallback404 = `<main style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:3rem 1rem;text-align:center;font-family:'Plus Jakarta Sans',system-ui,sans-serif;background:#090C10;color:#F3F6F9;"><div style="max-width:34rem;"><p style="font-family:monospace;font-size:0.875rem;font-weight:700;color:#10B981;margin:0 0 0.75rem;">404</p><h1 style="font-size:2.25rem;font-weight:800;margin:0 0 0.75rem;">Page Not Found</h1><p style="font-size:0.95rem;color:#94A3B8;line-height:1.6;margin:0 0 1.5rem;">We couldn’t find that page or tool on SmartTools PK.</p><a href="/" style="display:inline-block;background:#10B981;color:#052e16;font-weight:700;padding:0.7rem 1.4rem;border-radius:0.6rem;text-decoration:none;">Back to Home</a></div></main>`;
  writeRouteHtml(template, '404.html', seo404, fallback404);
  count += 1;

  return { htmlFiles: count, titleMin, titleMax, descMin, descMax, duplicateTitles, duplicateWordTitles, minToolWords };
}

if (runSitemap) {
  generateRobotsTxt();
  const totalUrls = generateSitemapXml();
  console.log(`[SEO] Generated public/robots.txt and public/sitemap.xml (${totalUrls} URLs) for ${SITE_URL}`);
}

if (runPrerender) {
  const stats = prerenderDist();
  console.log(
    `[SEO] Pre-rendered ${stats.htmlFiles} HTML pages | titles: ${stats.titleMin}-${stats.titleMax} chars | descs: ${stats.descMin}-${stats.descMax} chars | dupTitles: ${stats.duplicateTitles} | dupWords: ${stats.duplicateWordTitles} | minToolWords: ${stats.minToolWords}`,
  );
}
