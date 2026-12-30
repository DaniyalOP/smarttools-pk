interface SeoOptions {
  title: string;
  description: string;
  canonicalPath?: string;
  jsonLd?: Record<string, unknown> | null;
}

const DEFAULT_TITLE = 'SmartTools PK – All Your Online Tools in One Place';
const DEFAULT_DESC =
  'Free, fast, and privacy-first online tools for images, PDFs, text, developers, calculators, colors, SEO, audio, video, and files. Runs directly in your browser.';

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function applySeo({ title, description, canonicalPath, jsonLd }: SeoOptions) {
  const safeTitle = title || DEFAULT_TITLE;
  const safeDesc = description || DEFAULT_DESC;

  document.title = safeTitle;
  upsertMeta('name', 'description', safeDesc);
  upsertMeta('property', 'og:title', safeTitle);
  upsertMeta('property', 'og:description', safeDesc);
  upsertMeta('name', 'twitter:title', safeTitle);
  upsertMeta('name', 'twitter:description', safeDesc);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const path = canonicalPath ?? (typeof window !== 'undefined' ? window.location.pathname : '/');
  const fullUrl = `${origin}${path}`;

  upsertMeta('property', 'og:url', fullUrl);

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
