import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Shared Gemini client for general multimodal analysis (free-tier gemini-helium)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Audio TTS requires apiVersion: "v1beta"
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ALLOWED_VOICES = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);
const ALLOWED_LANGS = new Set(['ur-PK', 'ur-IN', 'en-US', 'en-GB']);
const MAX_CHUNK_CHARS = 8000;

// --- Shadow Remover security constants (memory-only, no disk) ---
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 25 * 1024 * 1024; // 25 MB
const MAX_MASK_BYTES = 10 * 1024 * 1024; // 10 MB
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQ = 10;
const FREE_USES_BEFORE_CAPTCHA = 3;
const CAPTCHA_TTL_MS = 5 * 60_000;
const JOB_TTL_MS = 60_000; // 60s auto-delete

const rateBuckets = new Map<string, number[]>();
const usageCounts = new Map<string, number>();
const captchaStore = new Map<string, { answer: string; expiresAt: number }>();
const activeJobs = new Map<string, { expiresAt: number; timer: NodeJS.Timeout }>();

function getClientIp(req: Request): string {
  return (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  const recent = (rateBuckets.get(ip) ?? []).filter((ts) => ts > cutoff);
  if (recent.length >= RATE_LIMIT_MAX_REQ) {
    const oldest = recent[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000));
    rateBuckets.set(ip, recent);
    return { allowed: false, retryAfterSec };
  }
  recent.push(now);
  rateBuckets.set(ip, recent);
  return { allowed: true, retryAfterSec: 0 };
}

function createCaptchaChallenge(): { id: string; question: string } {
  const now = Date.now();
  for (const [k, v] of captchaStore.entries()) {
    if (v.expiresAt <= now) captchaStore.delete(k);
  }
  const a = crypto.randomInt(2, 13);
  const b = crypto.randomInt(2, 13);
  const useSub = crypto.randomInt(0, 2) === 1;
  const big = Math.max(a, b);
  const small = Math.min(a, b);
  const question = useSub ? `${big} − ${small} = ?` : `${a} + ${b} = ?`;
  const answer = String(useSub ? big - small : a + b);
  const id = crypto.randomBytes(16).toString('hex');
  captchaStore.set(id, { answer, expiresAt: now + CAPTCHA_TTL_MS });
  return { id, question };
}

function verifyAndConsumeCaptcha(id: unknown, answer: unknown): boolean {
  if (typeof id !== 'string' || typeof answer !== 'string') return false;
  const entry = captchaStore.get(id);
  if (!entry) return false;
  captchaStore.delete(id); // single-use
  if (entry.expiresAt <= Date.now()) return false;
  const expected = Buffer.from(entry.answer, 'utf8');
  const provided = Buffer.from(answer.trim(), 'utf8');
  if (expected.length !== provided.length) return false;
  return crypto.timingSafeEqual(expected, provided);
}

function registerEphemeralJob(jobId: string): void {
  const existing = activeJobs.get(jobId);
  if (existing) clearTimeout(existing.timer);
  const timer = setTimeout(() => {
    activeJobs.delete(jobId);
  }, JOB_TTL_MS);
  timer.unref();
  activeJobs.set(jobId, { expiresAt: Date.now() + JOB_TTL_MS, timer });
}

function detectImageMagicMime(buf: Buffer): string | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

/**
 * Pure-TS in-memory EXIF/XMP/IPTC metadata stripper for JPEG, PNG, and WebP.
 * Runs before sending bytes to Gemini so camera/GPS metadata never leaves memory.
 */
function stripImageMetadata(buf: Buffer, mime: string): Buffer {
  try {
    if (mime === 'image/jpeg') {
      const out: Buffer[] = [buf.subarray(0, 2)]; // SOI
      let i = 2;
      while (i + 1 < buf.length && buf[i] === 0xff) {
        const marker = buf[i + 1];
        if (marker === 0xda) {
          // Start of Scan: copy remaining entropy-coded image data verbatim
          out.push(buf.subarray(i));
          break;
        }
        if (marker === 0xd9) {
          out.push(buf.subarray(i, i + 2));
          break;
        }
        if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd8)) {
          out.push(buf.subarray(i, i + 2));
          i += 2;
          continue;
        }
        if (i + 4 > buf.length) break;
        const segLen = buf.readUInt16BE(i + 2);
        const segEnd = i + 2 + segLen;
        if (segEnd > buf.length) break;
        // Strip APP1 (EXIF/XMP), APP13 (IPTC/Photoshop), and COM (comment)
        const shouldDrop = marker === 0xe1 || marker === 0xed || marker === 0xfe;
        if (!shouldDrop) {
          out.push(buf.subarray(i, segEnd));
        }
        i = segEnd;
      }
      return Buffer.concat(out);
    }

    if (mime === 'image/png') {
      const DROP_CHUNKS = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME']);
      const out: Buffer[] = [buf.subarray(0, 8)];
      let i = 8;
      while (i + 8 <= buf.length) {
        const length = buf.readUInt32BE(i);
        const type = buf.subarray(i + 4, i + 8).toString('ascii');
        const chunkEnd = i + 12 + length;
        if (chunkEnd > buf.length) break;
        if (!DROP_CHUNKS.has(type)) {
          out.push(buf.subarray(i, chunkEnd));
        }
        i = chunkEnd;
        if (type === 'IEND') break;
      }
      return Buffer.concat(out);
    }

    if (mime === 'image/webp') {
      const out: Buffer[] = [];
      let i = 12;
      while (i + 8 <= buf.length) {
        const fourcc = buf.subarray(i, i + 4).toString('ascii');
        const chunkSize = buf.readUInt32LE(i + 4);
        const padded = chunkSize + (chunkSize % 2);
        const chunkEnd = i + 8 + padded;
        if (chunkEnd > buf.length) break;
        if (fourcc !== 'EXIF' && fourcc !== 'XMP ') {
          const slice = Buffer.from(buf.subarray(i, chunkEnd));
          // Clear EXIF (0x08) and XMP (0x04) feature flags in VP8X header if present
          if (fourcc === 'VP8X' && slice.length >= 10) {
            slice[8] = slice[8] & ~(0x04 | 0x08);
          }
          out.push(slice);
        }
        i = chunkEnd;
      }
      const body = Buffer.concat(out);
      const header = Buffer.alloc(12);
      header.write('RIFF', 0, 'ascii');
      header.writeUInt32LE(4 + body.length, 4);
      header.write('WEBP', 8, 'ascii');
      return Buffer.concat([header, body]);
    }
  } catch {
    // Fall back safely if malformed optional segment encountered
  }
  return buf;
}

function logToolEvent(tool: string, status: number, startedAt: number): void {
  const durationMs = Date.now() - startedAt;
  console.log(JSON.stringify({ tool, status, durationMs }));
}

function parseBase64Payload(raw: unknown): Buffer | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const cleaned = raw.includes(',') ? raw.slice(raw.indexOf(',') + 1) : raw;
  if (!/^[A-Za-z0-9+/=\s]+$/.test(cleaned)) return null;
  try {
    return Buffer.from(cleaned, 'base64');
  } catch {
    return null;
  }
}

const app = express();
app.set('trust proxy', 1);

// Default tight JSON limit for standard routes
const defaultJson = express.json({ limit: '1mb' });
// Larger in-memory limit scoped strictly to Shadow Remover (25 MB binary ≈ 33.4 MB base64)
const shadowJson = express.json({ limit: '38mb' });

app.use((req, res, next) => {
  if (req.path === '/api/ai/shadow-remover') {
    shadowJson(req, res, next);
    return;
  }
  defaultJson(req, res, next);
});

// Prune expired rate-limit & captcha entries periodically
const pruneTimer = setInterval(() => {
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  for (const [ip, hits] of rateBuckets.entries()) {
    const alive = hits.filter((ts) => ts > cutoff);
    if (alive.length === 0) rateBuckets.delete(ip);
    else rateBuckets.set(ip, alive);
  }
  for (const [id, entry] of captchaStore.entries()) {
    if (entry.expiresAt <= now) captchaStore.delete(id);
  }
}, 60_000);
pruneTimer.unref();

// Health check for whether server-side TTS is configured (does not expose the key)
app.get('/api/tts/status', (_req: Request, res: Response) => {
  res.json({ available: Boolean(process.env.GEMINI_API_KEY?.trim()) });
});

app.get('/api/ai/status', (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const used = usageCounts.get(ip) ?? 0;
  res.json({
    available: Boolean(process.env.GEMINI_API_KEY?.trim()),
    freeUsesRemaining: Math.max(0, FREE_USES_BEFORE_CAPTCHA - used),
    captchaRequired: used >= FREE_USES_BEFORE_CAPTCHA,
    autoDeleteSeconds: Math.round(JOB_TTL_MS / 1000),
  });
});

app.get('/api/ai/captcha', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(createCaptchaChallenge());
});

app.post('/api/ai/shadow-remover', async (req: Request, res: Response) => {
  const startedAt = Date.now();
  const ip = getClientIp(req);
  let imageBuf: Buffer | null = null;
  let cleanImageBuf: Buffer | null = null;
  let maskBuf: Buffer | null = null;

  const respondError = (status: number, error: string, extra?: Record<string, unknown>) => {
    logToolEvent('shadow-remover', status, startedAt);
    res.status(status).json({ error, ...extra });
  };

  try {
    // 1. Rate limit: 10 requests / minute / IP
    const rl = checkRateLimit(ip);
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      respondError(429, 'Too many requests. Please wait a minute and try again.');
      return;
    }

    // 2. CAPTCHA enforcement after 3 free uses per IP
    const used = usageCounts.get(ip) ?? 0;
    if (used >= FREE_USES_BEFORE_CAPTCHA) {
      const validCaptcha = verifyAndConsumeCaptcha(req.body?.captchaId, req.body?.captchaAnswer);
      if (!validCaptcha) {
        respondError(403, 'Verification required before continuing.', { captchaRequired: true });
        return;
      }
    }

    // 3. Ensure server-side API key exists
    if (!process.env.GEMINI_API_KEY?.trim()) {
      respondError(503, 'AI shadow analysis is temporarily unavailable.');
      return;
    }

    // 4. Validate MIME + decode binary in memory (no disk writes)
    const claimedMime = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim().toLowerCase() : '';
    if (!ALLOWED_IMAGE_MIMES.has(claimedMime)) {
      respondError(400, 'Unsupported image format. Please upload a PNG, JPG, or WebP image.');
      return;
    }

    imageBuf = parseBase64Payload(req.body?.imageBase64);
    if (!imageBuf || imageBuf.length === 0) {
      respondError(400, 'A valid image file is required.');
      return;
    }
    if (imageBuf.length > MAX_IMAGE_BYTES) {
      respondError(413, 'Image exceeds the 25 MB limit.');
      return;
    }

    // 5. Strict magic-bytes verification matching declared MIME
    const detectedMime = detectImageMagicMime(imageBuf);
    if (!detectedMime || detectedMime !== claimedMime) {
      respondError(400, 'Invalid image file signature. Please upload a genuine PNG, JPG, or WebP.');
      return;
    }

    // Optional mask PNG validation
    const hasMask = Boolean(req.body?.maskBase64);
    if (hasMask) {
      maskBuf = parseBase64Payload(req.body?.maskBase64);
      if (!maskBuf || maskBuf.length > MAX_MASK_BYTES || detectImageMagicMime(maskBuf) !== 'image/png') {
        respondError(400, 'Invalid mask image provided.');
        return;
      }
    }

    const autoDetect = req.body?.autoDetect !== false;

    // 6. Strip EXIF/metadata strictly in memory before any upstream analysis
    cleanImageBuf = stripImageMetadata(imageBuf, detectedMime);
    const metadataBytesStripped = Math.max(0, imageBuf.length - cleanImageBuf.length);

    // 7. Call free-tier multimodal model (gemini-helium) to detect shadows & lighting lift settings
    const inputBlocks: Array<
      | { type: 'image'; mime_type: string; data: string }
      | { type: 'text'; text: string }
    > = [
      {
        type: 'image',
        mime_type: detectedMime,
        data: cleanImageBuf.toString('base64'),
      },
    ];

    if (maskBuf) {
      inputBlocks.push({
        type: 'image',
        mime_type: 'image/png',
        data: maskBuf.toString('base64'),
      });
    }

    inputBlocks.push({
      type: 'text',
      text: autoDetect
        ? `Analyze the first image for cast or unwanted shadows on subjects, products, documents, or backgrounds.${
            maskBuf
              ? ' A second binary mask image is attached where white marks the user-selected shadow area.'
              : ''
          } Return normalized bounding boxes (0 to 1000 scale: x, y, w, h) covering the key shadow regions to lighten, plus recommended shadow lift strength (10-95), feather softness (5-45), and warmth balance (-20 to 20).`
        : `Analyze only the shadow brightness inside the user-selected mask (second image if provided) and recommend natural lift strength (10-95), feather softness (5-45), and warmth balance (-20 to 20) to match surrounding lit surfaces. Return an empty regions array unless strong shadow borders exist.`,
    });

    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      const t = setTimeout(() => reject(new Error('UPSTREAM_TIMEOUT')), 14_000);
      t.unref();
    });

    const interaction = await Promise.race([
      ai.interactions.create({
        model: 'gemini-helium',
        input: inputBlocks,
        system_instruction:
          'You are a photography lighting analyst. Return concise JSON describing cast shadow bounding boxes and safe illumination lifting parameters without altering natural skin or object textures.',
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              regions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    x: { type: 'number' },
                    y: { type: 'number' },
                    w: { type: 'number' },
                    h: { type: 'number' },
                    intensity: { type: 'number' },
                    hardness: { type: 'string' },
                  },
                  required: ['x', 'y', 'w', 'h', 'intensity'],
                },
              },
              recommendedLift: { type: 'number' },
              recommendedFeather: { type: 'number' },
              warmthShift: { type: 'number' },
              summary: { type: 'string' },
            },
            required: ['regions', 'recommendedLift', 'recommendedFeather', 'warmthShift', 'summary'],
          },
        },
        store: false,
      }),
      timeoutPromise,
    ]);

    let parsed: {
      regions?: Array<{ x: number; y: number; w: number; h: number; intensity: number; hardness?: string }>;
      recommendedLift?: number;
      recommendedFeather?: number;
      warmthShift?: number;
      summary?: string;
    } = {};

    try {
      parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    } catch {
      parsed = {};
    }

    const regions = Array.isArray(parsed.regions)
      ? parsed.regions
          .slice(0, 12)
          .map((r) => ({
            x: Math.max(0, Math.min(1000, Number(r.x) || 0)),
            y: Math.max(0, Math.min(1000, Number(r.y) || 0)),
            w: Math.max(10, Math.min(1000, Number(r.w) || 0)),
            h: Math.max(10, Math.min(1000, Number(r.h) || 0)),
            intensity: Math.max(0.1, Math.min(1, Number(r.intensity) > 1 ? Number(r.intensity) / 100 : Number(r.intensity) || 0.65)),
            hardness: r.hardness === 'hard' ? 'hard' : 'soft',
          }))
      : [];

    const recommendedLift = Math.max(10, Math.min(95, Math.round(Number(parsed.recommendedLift) || 55)));
    const recommendedFeather = Math.max(5, Math.min(45, Math.round(Number(parsed.recommendedFeather) || 18)));
    const warmthShift = Math.max(-20, Math.min(20, Math.round(Number(parsed.warmthShift) || 2)));
    const summary = typeof parsed.summary === 'string'
      ? parsed.summary.slice(0, 180)
      : 'Lighting analysis ready.';

    const jobId = crypto.randomBytes(12).toString('hex');
    registerEphemeralJob(jobId);

    const nextCount = used + 1;
    usageCounts.set(ip, nextCount);

    logToolEvent('shadow-remover', 200, startedAt);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      jobId,
      autoDeleteSeconds: Math.round(JOB_TTL_MS / 1000),
      exifStripped: true,
      metadataBytesStripped,
      freeUsesRemaining: Math.max(0, FREE_USES_BEFORE_CAPTCHA - nextCount),
      captchaRequired: nextCount >= FREE_USES_BEFORE_CAPTCHA,
      analysis: {
        regions,
        recommendedLift,
        recommendedFeather,
        warmthShift,
        summary,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    const status =
      /429|RESOURCE_EXHAUSTED/i.test(msg)
        ? 429
        : /403|PERMISSION_DENIED/i.test(msg)
        ? 503
        : 500;
    respondError(status, 'Unable to process this image right now. Please try again shortly.');
  } finally {
    // Wipe sensitive image buffers from memory immediately after processing
    if (imageBuf) imageBuf.fill(0);
    if (cleanImageBuf && cleanImageBuf !== imageBuf) cleanImageBuf.fill(0);
    if (maskBuf) maskBuf.fill(0);
  }
});

app.post('/api/tts/synthesize', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.status(503).json({
        error: 'Server TTS key is not configured. Use the built-in Browser Voice mode below for free unlimited playback.',
      });
      return;
    }

    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const language = typeof req.body?.language === 'string' && ALLOWED_LANGS.has(req.body.language)
      ? req.body.language
      : 'en-US';
    const voice = typeof req.body?.voice === 'string' && ALLOWED_VOICES.has(req.body.voice)
      ? req.body.voice
      : 'Kore';
    const style = typeof req.body?.style === 'string' ? req.body.style.trim().slice(0, 120) : '';

    if (!rawText) {
      res.status(400).json({ error: 'Text chunk is required.' });
      return;
    }
    if (rawText.length > MAX_CHUNK_CHARS) {
      res.status(400).json({ error: `Text chunk exceeds ${MAX_CHUNK_CHARS} characters.` });
      return;
    }

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: rawText,
          ...(style
            ? {
                annotations: [
                  {
                    type: 'speech_metadata' as const,
                    style,
                  },
                ],
              }
            : {}),
        },
      ],
      response_format: {
        type: 'audio',
        mime_type: 'audio/l16',
        sample_rate: 24000,
      },
      generation_config: {
        speech_config: [
          {
            language,
            voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: `No audio returned by TTS engine (status: ${interaction.status ?? 'unknown'}).` });
      return;
    }

    res.json({
      data: audio.data,
      mimeType: audio.mime_type || 'audio/l16',
      sampleRate: 24000,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'TTS synthesis failed.';
    const status =
      /429|RESOURCE_EXHAUSTED/i.test(msg)
        ? 429
        : /403|PERMISSION_DENIED|API_KEY/i.test(msg)
        ? 403
        : 500;
    res.status(status).json({ error: msg });
  }
});

async function start() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const fsModule = await import('fs');

    // Serve static assets and clean-URL pre-rendered route directories (dist/<route>/index.html)
    app.use(express.static(distDir, { extensions: ['html'] }));

    // Fallback for any unmatched route: check dist/<path>/index.html, otherwise real HTTP 404
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API endpoint not found.' });
        return;
      }

      const safeRel = req.path.replace(/^\/+|\/+$/g, '');
      const candidate = safeRel ? path.resolve(distDir, safeRel, 'index.html') : path.join(distDir, 'index.html');
      if (candidate.startsWith(distDir) && fsModule.existsSync(candidate)) {
        res.status(200).sendFile(candidate);
        return;
      }

      const notFoundHtml = path.join(distDir, '404.html');
      if (fsModule.existsSync(notFoundHtml)) {
        res.status(404).sendFile(notFoundHtml);
        return;
      }
      res.status(404).sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SmartTools PK server listening on http://localhost:${PORT}`);
  });
}

void start();
