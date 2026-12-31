import {
  OG_IMAGE_ALT,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_URL,
  OG_IMAGE_WIDTH,
  SITE_NAME,
  STATIC_PAGE_SEO,
  toAbsoluteUrl,
} from './seoConfig';

interface SeoOptions {
  title: string;
  description: string;
  canonicalPath?: string;
  noindex?: boolean;
  jsonLd?: Record<string, unknown> | null;
}

const DEFAULT_SEO = STATIC_PAGE_SEO['/'];

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function applySeo({ title, description, canonicalPath, noindex, jsonLd }: SeoOptions) {
  const safeTitle = title || DEFAULT_SEO.title;
  const safeDesc = description || DEFAULT_SEO.description;
  const path = canonicalPath ?? (typeof window !== 'undefined' ? window.location.pathname : '/');
  const fullUrl = toAbsoluteUrl(path);

  document.title = safeTitle;
  upsertMeta('name', 'description', safeDesc);
  upsertMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');

  // OpenGraph tags
  upsertMeta('property', 'og:type', 'website');
  upsertMeta('property', 'og:site_name', SITE_NAME);
  upsertMeta('property', 'og:url', fullUrl);
  upsertMeta('property', 'og:title', safeTitle);
  upsertMeta('property', 'og:description', safeDesc);
  upsertMeta('property', 'og:image', OG_IMAGE_URL);
  upsertMeta('property', 'og:image:width', String(OG_IMAGE_WIDTH));
  upsertMeta('property', 'og:image:height', String(OG_IMAGE_HEIGHT));
  upsertMeta('property', 'og:image:alt', OG_IMAGE_ALT);

  // Twitter / X card tags
  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:url', fullUrl);
  upsertMeta('name', 'twitter:title', safeTitle);
  upsertMeta('name', 'twitter:description', safeDesc);
  upsertMeta('name', 'twitter:image', OG_IMAGE_URL);
  upsertMeta('name', 'twitter:image:alt', OG_IMAGE_ALT);

  let canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', fullUrl);

  const dynamicId = 'dynamic-jsonld';
  const existing = document.getElementById(dynamicId);
  if (jsonLd) {
    const script = existing || document.createElement('script');
    script.id = dynamicId;
    script.setAttribute('type', 'application/ld+json');
    script.textContent = JSON.stringify(jsonLd);
    if (!existing) document.head.appendChild(script);
  } else if (existing) {
    existing.remove();
  }
}
