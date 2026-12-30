export const BOOTSTRAPPED_ADMIN_EMAIL = 'junaidiqbal533@gmail.com';

// Exact validation constants mirrored from firebase-blueprint.json & firestore.rules
export const TOOL_CONFIG_CONSTRAINTS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  idMaxLength: 128,
  videoUrlMaxLength: 500,
  videoUrlPattern: /^(|https:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/.*)?)$/,
  titleMaxLength: 120,
  durationMaxLength: 20,
  durationPattern: /^(|[0-9]{1,2}:[0-9]{2}(:[0-9]{2})?|[0-9]{1,3}\s?(s|sec|m|min))$/,
  noteMaxLength: 400,
  announcementMaxLength: 240,
} as const;

export type VideoEmbedResult =
  | { kind: 'empty' }
  | { kind: 'iframe'; provider: 'YouTube' | 'Vimeo'; embedUrl: string; sourceUrl: string }
  | { kind: 'video'; provider: 'Direct Video'; embedUrl: string; sourceUrl: string }
  | { kind: 'invalid'; message: string };

const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const VIMEO_ID_RE = /^[0-9]{6,12}$/;
const DIRECT_VIDEO_EXT_RE = /\.(mp4|webm|ogg)(\?.*)?$/i;

export function parseVideoEmbed(rawUrl: string): VideoEmbedResult {
  const urlStr = rawUrl.trim();
  if (!urlStr) return { kind: 'empty' };

  if (urlStr.length > TOOL_CONFIG_CONSTRAINTS.videoUrlMaxLength) {
    return { kind: 'invalid', message: `Video URL must be under ${TOOL_CONFIG_CONSTRAINTS.videoUrlMaxLength} characters.` };
  }

  if (!TOOL_CONFIG_CONSTRAINTS.videoUrlPattern.test(urlStr)) {
    return { kind: 'invalid', message: 'Please enter a valid HTTPS video link (YouTube, Vimeo, or MP4/WebM).' };
  }

  let parsed: URL;
  try {
    parsed = new URL(urlStr);
  } catch {
    return { kind: 'invalid', message: 'Invalid URL format.' };
  }

  if (parsed.protocol !== 'https:') {
    return { kind: 'invalid', message: 'Only secure https:// video links are allowed.' };
  }

  const host = parsed.hostname.toLowerCase();

  // YouTube (watch, shorts, embed, live, youtu.be)
  if (host === 'youtu.be') {
    const id = parsed.pathname.replace(/^\//, '').split('/')[0];
    if (YOUTUBE_ID_RE.test(id)) {
      return {
        kind: 'iframe',
        provider: 'YouTube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`,
        sourceUrl: urlStr,
      };
    }
    return { kind: 'invalid', message: 'Could not find a valid YouTube video ID in this link.' };
  }

  if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com' || host === 'www.youtube-nocookie.com') {
    const vParam = parsed.searchParams.get('v');
    if (vParam && YOUTUBE_ID_RE.test(vParam)) {
      return {
        kind: 'iframe',
        provider: 'YouTube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${vParam}?rel=0&modestbranding=1`,
        sourceUrl: urlStr,
      };
    }
    const parts = parsed.pathname.split('/').filter(Boolean);
    if ((parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') && parts[1] && YOUTUBE_ID_RE.test(parts[1])) {
      return {
        kind: 'iframe',
        provider: 'YouTube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${parts[1]}?rel=0&modestbranding=1`,
        sourceUrl: urlStr,
      };
    }
    return { kind: 'invalid', message: 'Could not extract a valid YouTube video ID from this URL.' };
  }

  // Vimeo
  if (host === 'vimeo.com' || host === 'www.vimeo.com' || host === 'player.vimeo.com') {
    const parts = parsed.pathname.split('/').filter(Boolean);
    const id = parts[0] === 'video' ? parts[1] : parts[0];
    if (id && VIMEO_ID_RE.test(id)) {
      return {
        kind: 'iframe',
        provider: 'Vimeo',
        embedUrl: `https://player.vimeo.com/video/${id}`,
        sourceUrl: urlStr,
      };
    }
    return { kind: 'invalid', message: 'Could not extract a valid Vimeo video ID from this URL.' };
  }

  // Direct HTTPS video file
  if (DIRECT_VIDEO_EXT_RE.test(parsed.pathname)) {
    return {
      kind: 'video',
      provider: 'Direct Video',
      embedUrl: urlStr,
      sourceUrl: urlStr,
    };
  }

  return {
    kind: 'invalid',
    message: 'Supported links: YouTube (watch, Shorts, youtu.be), Vimeo, or direct HTTPS .mp4/.webm/.ogg video files.',
  };
}
