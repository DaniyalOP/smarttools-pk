# SmartTools PK

A fast, responsive, privacy-first All-in-One Online Tools Platform built with React, TypeScript, Vite, and Tailwind CSS. Most utilities process files and text directly inside the user's browser memory with zero hidden uploads.

## Features

- **12 Tool Categories** covering 100+ dedicated tool routes:
  - Image Tools (21): JPG/PNG/WEBP conversions, Compressor, Resizer, Cropper, Rotator, Flipper, Base64, Color Picker, EXIF Metadata Viewer, Blur, Watermark, Grayscale, Batch Resizer + ZIP, Background Remover (client-side flood fill + Magic Wand), and Object Remover (local boundary-diffusion inpainting).
  - PDF Tools (11): Merge, Split, Compress (structure optimization), PDF to JPG, JPG to PDF, Page Extractor, Rotate, Page Organizer, Metadata Viewer, plus transparently labeled Coming Soon pages for AES encryption & authorized unlocking.
  - Text Tools (16): Word/Character/Sentence Counters, Case Converters, Space Cleaner, Reverser, Sorter, Duplicate Remover, Find & Replace, LCS Diff Checker, Lorem Ipsum, Slug, UTF-8 Base64.
  - Developer Tools (18): JSON Formatter/Validator/Minifier, XML & HTML Formatters, CSS & JS Minifiers, URL & HTML Encoders/Decoders, UUID v4, QR Code, Web Crypto Hash Generator, Regex Tester, Timestamp Converter, Color Converter, Public JWT Decoder.
  - Calculator Tools (14): Basic, Safe Scientific (no `eval`), Percentage, Discount, GST (with Pakistan preset rates), Age, Date Difference, Time, and multi-unit converters.
  - Unit Conversion (9): Meters/Feet, km/Miles, °C/°F, kg/Pounds, Liters/Gallons, Bytes to KB/MB/GB.
  - Color Tools (8): HEX/RGB/HSL converters, Visual Picker, Gradient & CSS Gradient Generators, Palette Generator, WCAG Contrast Checker.
  - Generator Tools (8): Web Crypto Password Generator, Random Number/Text, QR Code, Username, Strength Checker, UUID v4, JsBarcode Generator.
  - SEO Tools (10): Meta Tags, Title Checker, Description Helper, Robots.txt, XML Sitemap, Slug, Word Counter, Keyword Density Analyzer, Open Graph Preview, Canonical URL Generator.
  - Audio Tools (7): Format Info Viewer, Audio Trimmer (WAV export), Volume Normalizer (WAV export), MP3 to WAV decoder, Urdu & English Text-to-Speech (10,000+ words with offline Browser Voice + optional server-side Studio WAV export via `/api/tts/synthesize`), and honest Coming Soon notice for WAV to MP3 encoding.
  - Video Tools (6): Metadata Viewer, Thumbnail Extractor, Video Trimmer (MediaRecorder WebM), Video to GIF (pure TypeScript GIF89a encoder), GIF to Video (ImageDecoder + MediaRecorder), and honest Coming Soon notice for H.264 compression.
  - File Tools (10): File Size Checker, Magic-Byte Type Detector, MIME Lookup, Web Crypto File Hash, ZIP Creator/Extractor, CSV↔JSON, XML→JSON, File Metadata Viewer.
- **Dark / Light Theme** persisted in `localStorage`.
- **Code Splitting**: Heavy suites (`pdf-lib`, `pdfjs-dist`, `jszip`, `qrcode`, `jsbarcode`) load lazily per route so the homepage stays fast.
- **Dynamic SEO**: Per-page `<title>`, `<meta name="description">`, Open Graph, canonical URL, and JSON-LD structured data, plus `public/robots.txt` and `public/sitemap.xml`.
- **Optional Long-Form TTS Backend (`server.ts`)**: Exposes `GET /api/tts/status` and `POST /api/tts/synthesize` (powered by `GEMINI_API_KEY` server-side) for generating downloadable 24 kHz WAV speech from 10,000+ word Urdu & English texts. Offline Browser Voice playback works with zero server setup.

## Local Installation

```bash
npm install
npm run dev
```

Visit `http://localhost:3000` in your browser.

## Production Build & Type Check

```bash
npm run lint
npm run build
npm run preview
```

## Deploying to GitHub & Vercel

1. Push this repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com).
3. Framework preset: **Vite** · Build command: `npm run build` · Output directory: `dist`.
4. The included `vercel.json` rewrites all client-side routes to `/index.html`.
5. Update `public/robots.txt` and `public/sitemap.xml` with your production domain.

## Adding a New Tool

1. Add the tool metadata object to `TOOLS` in `src/data/tools.ts` (set `slug`, `name`, `category`, `suite`, `metaTitle`, `metaDescription`, `status`, and `faqs`).
2. Add the tool's UI handler inside the matching suite under `src/components/tools/<suite>/`.
3. It automatically appears in search, its category page, All Tools, and `/tools/<slug>`.

## Security Notes

- No `eval()` or `new Function()` is used anywhere in the codebase.
- All file uploads validate type and sensible browser memory limits.
- Temporary object URLs are revoked on cleanup.
- JWT decoding is explicitly marked for public inspection without signature verification.
- No API keys, trackers, or advertising scripts are embedded.
