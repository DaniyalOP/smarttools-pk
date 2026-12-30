import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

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

const app = express();
app.use(express.json({ limit: '1mb' }));

// Health check for whether server-side TTS is configured (does not expose the key)
app.get('/api/tts/status', (_req: Request, res: Response) => {
  res.json({ available: Boolean(process.env.GEMINI_API_KEY?.trim()) });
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
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SmartTools PK server listening on http://localhost:${PORT}`);
  });
}

void start();
