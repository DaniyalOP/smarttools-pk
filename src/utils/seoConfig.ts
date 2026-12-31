import type { CategoryDefinition, ToolDefinition } from '../types/tool';

export const SITE_URL = 'https://smarttools-pk-n1a7.vercel.app';
export const SITE_NAME = 'SmartTools PK';
export const OG_IMAGE_URL = `${SITE_URL}/og-image.jpg`;
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
export const OG_IMAGE_ALT = 'SmartTools PK – 144 Free Online Tools in One Place';

export interface RouteSeoData {
  title: string;
  description: string;
  canonicalPath: string;
  noindex?: boolean;
  jsonLd?: Record<string, unknown> | null;
}

function cleanText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function trimToWord(str: string, maxLen: number): string {
  const s = cleanText(str);
  if (s.length <= maxLen) return s;
  const cut = s.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(' ');
  const trimmed = lastSpace > maxLen * 0.55 ? cut.slice(0, lastSpace) : cut;
  return trimmed.replace(/[\s,;:–—\-|&/]+$/, '').trim();
}

/**
 * Normalizes a page title into the optimal 50-60 character SEO range
 * while always ending with " | SmartTools PK".
 */
export function fitTitle(rawTitle: string, fallbackKeyword = 'Free Online Tool'): string {
  const suffix = ` | ${SITE_NAME}`;
  let base = cleanText(rawTitle)
    .replace(/\s*\|\s*SmartTools PK$/i, '')
    .replace(/\s*[–—-]\s*SmartTools PK$/i, '')
    .trim();

  // Remove any trailing dangling separators
  base = base.replace(/[\s,;:–—\-|&]+$/, '').trim();

  if (base.length + suffix.length > 60) {
    // Prefer shortening after dash/colon first so the core tool name stays intact
    const maxBase = 60 - suffix.length;
    base = trimToWord(base, maxBase);
  }

  let candidate = `${base}${suffix}`;
  if (candidate.length >= 50 && candidate.length <= 60) {
    return candidate;
  }

  // Enrich short titles naturally to stay within 50-60 chars
  const extras = [
    ` – ${fallbackKeyword}`,
    ' – Free Online Tool',
    ' – Fast Free Utility',
    ' Online Tool',
    ' – Free Online',
    ' Free Online',
    ' Online',
    ' Free',
  ];

  for (const extra of extras) {
    const next = `${base}${extra}${suffix}`;
    if (next.length >= 50 && next.length <= 60) {
      return next;
    }
  }

  // If still short, pick the closest enrichment that fits <= 60 chars
  let best = candidate;
  for (const extra of extras) {
    const next = `${base}${extra}${suffix}`;
    if (next.length <= 60 && next.length > best.length) {
      best = next;
    }
  }

  if (best.length < 50) {
    const baseWithoutBrand = best.slice(0, -suffix.length);
    const padPhrases = [' Fast & Private', ' for Browser', ' Online Utility', ' Tool'];
    for (const p of padPhrases) {
      const next = `${baseWithoutBrand}${p}${suffix}`;
      if (next.length >= 50 && next.length <= 60) return next;
      if (next.length <= 60 && next.length > best.length) best = next;
    }
  }

  return best;
}

/**
 * Normalizes a meta description into the optimal 140-160 character SEO range
 * ending cleanly on a complete word/sentence.
 */
export function fitDescription(rawDesc: string, label?: string): string {
  let desc = cleanText(rawDesc);
  if (!desc && label) {
    desc = `Use ${label} free online on ${SITE_NAME} for fast, private browser-based processing.`;
  }

  // Strip trailing ellipsis or stray punctuation before normalizing
  desc = desc.replace(/\s*\.\.\.$/, '').trim();
  if (desc && !/[.!?]$/.test(desc)) desc += '.';

  if (desc.length >= 140 && desc.length <= 160) {
    return desc;
  }

  if (desc.length > 160) {
    const trimmed = trimToWord(desc.replace(/[.!?]+$/, ''), 159);
    return `${trimmed}.`;
  }

  // Append natural, non-repetitive CTA sentences until within 140-160 chars
  const additions = [
    ` Free, fast, and private in your browser on ${SITE_NAME}.`,
    ' Free, fast, and runs privately in your browser.',
    ` Try it free online with ${SITE_NAME} today.`,
    ' No signup or software install required.',
    ' Fast, private, and free online.',
    ' Works on mobile and desktop.',
    ' Instant results, zero signup.',
    ' Try it free right now.',
    ` On ${SITE_NAME}.`,
  ];

  let out = desc;
  for (const add of additions) {
    const lowerAdd = add.trim().toLowerCase().slice(0, 12);
    if (out.toLowerCase().includes(lowerAdd)) continue;
    const candidate = `${out}${add}`;
    if (candidate.length >= 140 && candidate.length <= 160) {
      return candidate;
    }
  }

  // Build safely to land inside 140-160 chars
  const fallbackEnd = label
    ? ` Use ${label} free on ${SITE_NAME} — fast, private, and browser-based with no signup required.`
    : ` Fast, free, and private browser-based processing on ${SITE_NAME} with no signup required.`;
  const combined = `${out}${fallbackEnd}`;
  if (combined.length <= 160 && combined.length >= 140) return combined;
  if (combined.length > 160) {
    const cut = trimToWord(combined.replace(/[.!?]+$/, ''), 159);
    return `${cut}.`;
  }
  return out;
}

const SUITE_KEYWORD: Record<string, string> = {
  image: 'Free Image Tool',
  pdf: 'Free PDF Tool',
  text: 'Free Text Tool',
  developer: 'Free Dev Tool',
  calculator: 'Free Calculator',
  unit: 'Unit Converter',
  color: 'Free Color Tool',
  generator: 'Free Generator',
  seo: 'Free SEO Tool',
  audio: 'Free Audio Tool',
  video: 'Free Video Tool',
  file: 'Free File Tool',
  data: 'Free Data Tool',
  ai: 'AI Photo Tool',
  pro: 'Free Online Tool',
};

const SUITE_SCHEMA_CAT: Record<string, string> = {
  image: 'MultimediaApplication',
  pdf: 'BusinessApplication',
  text: 'UtilitiesApplication',
  developer: 'DeveloperApplication',
  calculator: 'FinanceApplication',
  unit: 'UtilitiesApplication',
  color: 'DesignApplication',
  generator: 'UtilitiesApplication',
  seo: 'BusinessApplication',
  audio: 'MultimediaApplication',
  video: 'MultimediaApplication',
  file: 'UtilitiesApplication',
  data: 'UtilitiesApplication',
  ai: 'MultimediaApplication',
  pro: 'BusinessApplication',
};

export function buildToolSeo(tool: ToolDefinition): RouteSeoData {
  const canonicalSlug = tool.canonicalSlug || tool.slug;
  const canonicalPath = `/tools/${canonicalSlug}`;
  const fullUrl = `${SITE_URL}${canonicalPath}`;
  const keyword = SUITE_KEYWORD[tool.suite] || 'Free Online Tool';
  const rawTitle = tool.metaTitle || `${tool.name} – ${keyword}`;
  const title = fitTitle(rawTitle, keyword);
  const rawDesc = tool.metaDescription || tool.shortDescription || tool.description;
  const description = fitDescription(rawDesc, tool.name);

  return {
    title,
    description,
    canonicalPath,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: tool.name,
      url: fullUrl,
      image: OG_IMAGE_URL,
      applicationCategory: SUITE_SCHEMA_CAT[tool.suite] || 'UtilitiesApplication',
      operatingSystem: 'All',
      description,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
    },
  };
}

export function buildCategorySeo(category: CategoryDefinition, toolCount?: number): RouteSeoData {
  const canonicalPath = `/category/${category.slug}`;
  const fullUrl = `${SITE_URL}${canonicalPath}`;
  const displayName = category.name.replace(/[^\w\s&/+.-]/g, '').trim();
  const title = fitTitle(`${displayName} – Free Online Utilities`, 'Free Tools');
  const baseDesc = toolCount
    ? `Explore ${toolCount} free ${displayName.toLowerCase()} on ${SITE_NAME}. ${category.metaDescription}`
    : category.metaDescription;
  const description = fitDescription(baseDesc, displayName);

  return {
    title,
    description,
    canonicalPath,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `${displayName} | ${SITE_NAME}`,
      url: fullUrl,
      description,
      isPartOf: {
        '@type': 'WebSite',
        name: SITE_NAME,
        url: SITE_URL,
      },
    },
  };
}

export const STATIC_PAGE_SEO: Record<string, RouteSeoData> = {
  '/': {
    title: 'SmartTools PK – 144 Free Online Tools & Web Utilities',
    description:
      'Use 144 free online tools for images, PDFs, text, code, calculators, SEO, audio, video, and data cleaning. Fast, private, browser-based utilities.',
    canonicalPath: '/',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      image: OG_IMAGE_URL,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'All',
      description:
        'Use 144 free online tools for images, PDFs, text, code, calculators, SEO, audio, video, and data cleaning directly in your browser.',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    },
  },
  '/all-tools': {
    title: 'All 144 Free Online Tools Directory | SmartTools PK',
    description:
      'Browse and search all 144 free browser-based tools across 14 categories including Image, PDF, Text, Developer, Calculator, SEO, Audio, Video, and AI.',
    canonicalPath: '/all-tools',
  },
  '/categories': {
    title: 'Browse All 14 Online Tool Categories | SmartTools PK',
    description:
      'Explore 14 utility categories on SmartTools PK: Image, PDF, Text, Developer, Calculators, Units, Color, Generators, SEO, Audio, Video, Files, Data & AI.',
    canonicalPath: '/categories',
  },
  '/about': {
    title: 'About SmartTools PK – Fast Private Online Utilities',
    description:
      'Learn how SmartTools PK delivers 144 free browser-based online utilities with privacy-first local processing, clear limits, and zero hidden uploads.',
    canonicalPath: '/about',
  },
  '/contact': {
    title: 'Contact SmartTools PK – Support & Tool Suggestions',
    description:
      'Send feedback, bug reports, or new tool requests to SmartTools PK. Help us improve our free online image, PDF, developer, data, and AI utilities.',
    canonicalPath: '/contact',
  },
  '/faq': {
    title: 'Frequently Asked Questions & Guides | SmartTools PK',
    description:
      'Find answers about SmartTools PK privacy, local browser processing, supported file formats, size limits, AI tools, and free unlimited online usage.',
    canonicalPath: '/faq',
  },
  '/privacy': {
    title: 'Privacy Policy – Local Browser First | SmartTools PK',
    description:
      'Read how SmartTools PK protects your privacy with client-side browser processing, zero hidden uploads, EXIF stripping, and 60s memory-only AI cleanup.',
    canonicalPath: '/privacy',
  },
  '/terms': {
    title: 'Terms of Service & Usage Guidelines | SmartTools PK',
    description:
      'Review the terms and acceptable use guidelines for accessing SmartTools PK free online image, PDF, text, developer, calculator, data, and AI tools.',
    canonicalPath: '/terms',
  },
  '/disclaimer': {
    title: 'Disclaimer & Usage Accuracy Notice | SmartTools PK',
    description:
      'Read accuracy and technical limitation disclaimers for calculators, tax, Zakat, unit converters, media processors, and inspection utilities online.',
    canonicalPath: '/disclaimer',
  },
  '/admin': {
    title: 'Admin Dashboard – Platform Controls | SmartTools PK',
    description:
      'Restricted admin control panel for managing SmartTools PK tool visibility, featured guides, announcements, and platform configuration settings.',
    canonicalPath: '/admin',
    noindex: true,
  },
  '/404': {
    title: 'Page Not Found – Error 404 Message | SmartTools PK',
    description:
      'Sorry, the page or tool you requested could not be found on SmartTools PK. Search our directory or return home to explore 144 free online tools.',
    canonicalPath: '/404',
    noindex: true,
  },
};

export function toAbsoluteUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${SITE_URL}${normalized}`;
}
