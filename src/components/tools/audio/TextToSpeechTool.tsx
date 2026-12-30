import { ChevronDown, Download, FileText, Pause, Play, SkipBack, SkipForward, Square, Upload, Volume2 } from 'lucide-react';
import { type ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useProgress } from '../../../context/ProgressContext';
import { formatBytes, triggerBlobDownload } from '../../../utils/format';
import { StatusBanner } from '../../ui/StatusBanner';

const MAX_WORDS = 25000;
const MAX_CHARS = 220000;
const BROWSER_CHUNK_CHARS = 200;
const STUDIO_CHUNK_CHARS = 2200;

const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed px-5 py-2.5 text-sm font-medium text-white transition-colors cursor-pointer whitespace-nowrap';
const btnSecondary =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] hover:bg-slate-100 dark:hover:bg-[#152038] disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap';
const inputCls =
  'h-11 rounded-lg border border-slate-300 dark:border-[#2a3b57] bg-white dark:bg-[#0A101D] px-3.5 text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none';
const selectCls = `${inputCls} w-full appearance-none pr-12 font-medium cursor-pointer`;

const STUDIO_VOICES = [
  { id: 'Kore', label: 'Kore (Balanced, clear)' },
  { id: 'Puck', label: 'Puck (Warm, expressive)' },
  { id: 'Charon', label: 'Charon (Deep, calm)' },
  { id: 'Fenrir', label: 'Fenrir (Strong, authoritative)' },
  { id: 'Zephyr', label: 'Zephyr (Soft, natural)' },
];

const URDU_SAMPLE =
  'خوش آمدید! اسمارٹ ٹولز پی کے کے اردو ٹیکسٹ ٹو سپیچ ٹول کے ذریعے آپ دس ہزار الفاظ یا اس سے بھی طویل تحریروں کو آسانی سے آواز میں تبدیل کر سکتے ہیں۔ یہ ٹول خودکار طور پر آپ کے متن کو جملوں کے مطابق حصوں میں تقسیم کرتا ہے تاکہ طویل مضامین، کتابیں اور خبریں بغیر رکے سنی جا سکیں۔ آپ اپنی پسند کے مطابق آواز کی رفتار، پچ اور لہجہ منتخب کر سکتے ہیں۔';

const ENGLISH_SAMPLE =
  'Welcome to SmartTools PK Text-to-Speech. Paste or upload articles, books, scripts, or study notes with 10,000 words or more. The tool automatically splits long text along natural sentence boundaries so playback never stalls and you can jump to any section at any time.';

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function splitTextIntoChunks(text: string, maxChars: number): string[] {
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  const paragraphs = cleaned.split(/\n+/);
  const sentences: string[] = [];

  for (const para of paragraphs) {
    const p = para.trim();
    if (!p) continue;
    // Split on English and Urdu sentence terminators while keeping the terminator
    const parts = p.match(/[^.!?۔؟\n]+[.!?۔؟]*\s*/g) ?? [p];
    for (const part of parts) {
      const s = part.trim();
      if (!s) continue;
      if (s.length <= maxChars) {
        sentences.push(s);
      } else {
        const words = s.split(/\s+/);
        let cur = '';
        for (const word of words) {
          if (!cur) {
            cur = word;
          } else if (cur.length + 1 + word.length <= maxChars) {
            cur += ` ${word}`;
          } else {
            sentences.push(cur);
            cur = word;
          }
        }
        if (cur) sentences.push(cur);
      }
    }
  }

  const chunks: string[] = [];
  let buffer = '';
  for (const s of sentences) {
    if (!buffer) {
      buffer = s;
    } else if (buffer.length + 1 + s.length <= maxChars) {
      buffer += ` ${s}`;
    } else {
      chunks.push(buffer);
      buffer = s;
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks;
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function stripWavHeaderIfPresent(bytes: Uint8Array): Uint8Array {
  if (
    bytes.length > 44 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x41 &&
    bytes[10] === 0x56 &&
    bytes[11] === 0x45
  ) {
    return bytes.slice(44);
  }
  return bytes;
}

function buildWavFromPcmChunks(pcmChunks: Uint8Array[], sampleRate = 24000): Blob {
  let totalBytes = 0;
  for (const c of pcmChunks) totalBytes += c.byteLength;
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const writeStr = (off: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + totalBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, totalBytes, true);

  const blobParts: BlobPart[] = [header];
  for (const chunk of pcmChunks) {
    blobParts.push(new Uint8Array(chunk));
  }
  return new Blob(blobParts, { type: 'audio/wav' });
}

export function TextToSpeechTool({ defaultLang }: { defaultLang: 'ur-PK' | 'en-US' }) {
  const { setTaskProgress, completeTaskProgress, clearTaskProgress } = useProgress();
  const isUrdu = defaultLang.startsWith('ur');
  const [text, setText] = useState(isUrdu ? URDU_SAMPLE : ENGLISH_SAMPLE);
  const [engine, setEngine] = useState<'browser' | 'studio'>('studio');
  const [studioAvailable, setStudioAvailable] = useState<boolean | null>(null);
  const [language, setLanguage] = useState<string>(defaultLang);
  const [rate, setRate] = useState(1);
  const [pitch, setPitch] = useState(1);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState('');
  const [studioVoice, setStudioVoice] = useState('Kore');
  const [studioStyle, setStudioStyle] = useState('Clear, natural narration');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  // Browser playback state
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [activeChunk, setActiveChunk] = useState(0);
  const playingRef = useRef(false);
  const chunkIndexRef = useRef(0);

  // Studio synthesis state
  const [studioBusy, setStudioBusy] = useState(false);
  const [studioProgress, setStudioProgress] = useState<{ done: number; total: number } | null>(null);
  const [studioWavBlob, setStudioWavBlob] = useState<Blob | null>(null);
  const [studioWavUrl, setStudioWavUrl] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const words = useMemo(() => countWords(text), [text]);
  const chars = text.length;
  const estMinutes = words > 0 ? Math.max(1, Math.round(words / 140)) : 0;

  const browserChunks = useMemo(() => splitTextIntoChunks(text, BROWSER_CHUNK_CHARS), [text]);
  const studioChunks = useMemo(() => splitTextIntoChunks(text, STUDIO_CHUNK_CHARS), [text]);
  const activeChunks = engine === 'browser' ? browserChunks : studioChunks;

  const synthSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    setLanguage(defaultLang);
    setText(defaultLang.startsWith('ur') ? URDU_SAMPLE : ENGLISH_SAMPLE);
    stopBrowserPlayback();
    setActiveChunk(0);
  }, [defaultLang]);

  useEffect(() => {
    let active = true;
    fetch('/api/tts/status')
      .then((r) => (r.ok ? r.json() : { available: false }))
      .then((d: { available?: boolean }) => {
        if (!active) return;
        const ok = Boolean(d.available);
        setStudioAvailable(ok);
        if (!ok) setEngine('browser');
      })
      .catch(() => {
        if (!active) return;
        setStudioAvailable(false);
        setEngine('browser');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!synthSupported) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
      const langPrefix = isUrdu ? 'ur' : 'en';
      const exact = list.find((v) => v.lang.toLowerCase().startsWith(language.toLowerCase()));
      const fallback = list.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
      const picked = exact ?? fallback;
      if (picked && !list.some((v) => v.voiceURI === selectedVoiceUri)) {
        setSelectedVoiceUri(picked.voiceURI);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
      window.speechSynthesis.cancel();
    };
  }, [synthSupported, isUrdu, language, selectedVoiceUri]);

  useEffect(() => {
    if (!studioWavBlob) {
      setStudioWavUrl(null);
      return;
    }
    const url = URL.createObjectURL(studioWavBlob);
    setStudioWavUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [studioWavBlob]);

  const sortedVoices = useMemo(() => {
    const prefix = isUrdu ? 'ur' : 'en';
    const seen = new Set<string>();
    const unique: SpeechSynthesisVoice[] = [];
    for (const v of voices) {
      const dedupeKey = `${v.voiceURI}::${v.lang}::${v.name}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      unique.push(v);
    }
    return unique.sort((a, b) => {
      const am = a.lang.toLowerCase().startsWith(prefix) ? 0 : 1;
      const bm = b.lang.toLowerCase().startsWith(prefix) ? 0 : 1;
      if (am !== bm) return am - bm;
      return a.name.localeCompare(b.name);
    });
  }, [voices, isUrdu]);

  const hasMatchingBrowserVoice = useMemo(() => {
    const prefix = isUrdu ? 'ur' : 'en';
    return voices.some((v) => v.lang.toLowerCase().startsWith(prefix));
  }, [voices, isUrdu]);

  const stopBrowserPlayback = () => {
    playingRef.current = false;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setIsPaused(false);
  };

  const speakChunkAt = (index: number) => {
    if (!synthSupported) {
      setError('Your browser does not support Web Speech synthesis. Try Studio AI Audio mode instead.');
      return;
    }
    if (index < 0 || index >= browserChunks.length) {
      stopBrowserPlayback();
      setStatusMsg('Finished reading all chunks.');
      return;
    }

    playingRef.current = true;
    chunkIndexRef.current = index;
    setActiveChunk(index);
    setIsSpeaking(true);
    setIsPaused(false);
    setError(null);

    const speakPct = Math.round(((index + 1) / Math.max(1, browserChunks.length)) * 100);
    setTaskProgress(`Reading audio (${index + 1}/${browserChunks.length})`, speakPct);

    const utter = new SpeechSynthesisUtterance(browserChunks[index]);
    utter.lang = language;
    utter.rate = rate;
    utter.pitch = pitch;
    const chosenVoice = voices.find((v) => v.voiceURI === selectedVoiceUri);
    if (chosenVoice) utter.voice = chosenVoice;

    utter.onend = () => {
      if (!playingRef.current) return;
      const next = chunkIndexRef.current + 1;
      if (next < browserChunks.length) {
        speakChunkAt(next);
      } else {
        stopBrowserPlayback();
        completeTaskProgress('Completed full text playback!');
        setStatusMsg('Completed full text playback.');
      }
    };
    utter.onerror = (ev) => {
      if (!playingRef.current) return;
      if (ev.error === 'interrupted' || ev.error === 'canceled') return;
      stopBrowserPlayback();
      clearTaskProgress();
      setError(`Browser speech error: ${ev.error}. Try switching voices or using Real AI Voice mode.`);
    };

    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  };

  const handleBrowserPlayPause = () => {
    if (!browserChunks.length) {
      setError('Enter or upload some text first.');
      return;
    }
    if (isSpeaking && !isPaused) {
      window.speechSynthesis.pause();
      setIsPaused(true);
      return;
    }
    if (isSpeaking && isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
      return;
    }
    speakChunkAt(activeChunk >= browserChunks.length ? 0 : activeChunk);
  };

  const handleJumpChunk = (idx: number) => {
    const clamped = Math.max(0, Math.min(activeChunks.length - 1, idx));
    setActiveChunk(clamped);
    if (engine === 'browser' && isSpeaking) {
      speakChunkAt(clamped);
    }
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setError(null);
    if (f.size > 5 * 1024 * 1024) {
      setError('Please choose a text file under 5 MB.');
      return;
    }
    try {
      const content = await f.text();
      if (content.length > MAX_CHARS) {
        setText(content.slice(0, MAX_CHARS));
        setStatusMsg(`Loaded first ${MAX_CHARS.toLocaleString()} characters from ${f.name}.`);
      } else {
        setText(content);
        setStatusMsg(`Loaded ${countWords(content).toLocaleString()} words from ${f.name}.`);
      }
      setActiveChunk(0);
      stopBrowserPlayback();
      setStudioWavBlob(null);
    } catch {
      setError('Could not read the selected text file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleStudioGenerate = async () => {
    if (!studioChunks.length) {
      setError('Enter or upload some text first.');
      return;
    }
    if (words > MAX_WORDS) {
      setError(`Text exceeds ${MAX_WORDS.toLocaleString()} words limit.`);
      return;
    }
    setError(null);
    setStatusMsg(null);
    setStudioWavBlob(null);
    setStudioBusy(true);
    setStudioProgress({ done: 0, total: studioChunks.length });
    setTaskProgress(
      `Generating ${isUrdu ? 'Urdu' : 'English'} AI Voice (0/${studioChunks.length})`,
      5,
    );

    const controller = new AbortController();
    abortRef.current = controller;
    const pcmParts: Uint8Array[] = [];

    try {
      for (let i = 0; i < studioChunks.length; i++) {
        setActiveChunk(i);
        const startPct = Math.max(5, Math.round((i / studioChunks.length) * 100));
        setTaskProgress(
          `Generating ${isUrdu ? 'Urdu' : 'English'} AI Voice (${i + 1}/${studioChunks.length})`,
          startPct,
        );
        const resp = await fetch('/api/tts/synthesize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            text: studioChunks[i],
            language,
            voice: studioVoice,
            style: studioStyle.trim() || undefined,
          }),
        });

        const payload = (await resp.json()) as { data?: string; mimeType?: string; error?: string };
        if (!resp.ok || !payload.data) {
          throw new Error(payload.error || `Server returned HTTP ${resp.status}.`);
        }

        const rawBytes = base64ToBytes(payload.data);
        const pcm = stripWavHeaderIfPresent(rawBytes);
        pcmParts.push(pcm);
        const done = i + 1;
        setStudioProgress({ done, total: studioChunks.length });
        setTaskProgress(
          `Generating ${isUrdu ? 'Urdu' : 'English'} AI Voice (${done}/${studioChunks.length})`,
          Math.round((done / studioChunks.length) * 100),
        );
      }

      const combinedWav = buildWavFromPcmChunks(pcmParts, 24000);
      setStudioWavBlob(combinedWav);
      completeTaskProgress(`Audio ready! (${words.toLocaleString()} words)`);
      setStatusMsg(
        `Generated complete WAV audio for ${words.toLocaleString()} words (${studioChunks.length} chunk${studioChunks.length === 1 ? '' : 's'}). Play or download below.`
      );
    } catch (err) {
      clearTaskProgress();
      if (err instanceof DOMException && err.name === 'AbortError') {
        setStatusMsg('Generation canceled.');
      } else {
        setError(err instanceof Error ? err.message : 'Studio TTS generation failed.');
      }
    } finally {
      setStudioBusy(false);
      abortRef.current = null;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/70 dark:bg-[#0A101D] p-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              stopBrowserPlayback();
              setEngine('studio');
              setError(null);
            }}
            className={
              engine === 'studio'
                ? 'inline-flex items-center gap-2 rounded-lg border border-emerald-500 bg-emerald-600/15 px-4 py-2 text-sm font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer'
                : btnSecondary
            }
          >
            <Volume2 className="w-4 h-4" /> Real AI Voice (Listen &amp; Download WAV)
          </button>
          <button
            type="button"
            onClick={() => {
              setEngine('browser');
              setError(null);
            }}
            className={
              engine === 'browser'
                ? 'inline-flex items-center gap-2 rounded-lg border border-blue-500 bg-blue-600/10 px-4 py-2 text-sm font-medium text-blue-600 dark:text-blue-400 cursor-pointer'
                : btnSecondary
            }
          >
            <Play className="w-4 h-4" /> Device Voice (Offline Fallback)
          </button>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          Supports 10,000+ words (up to {MAX_WORDS.toLocaleString()} words)
        </div>
      </div>

      {engine === 'browser' && isUrdu && voices.length > 0 && !hasMatchingBrowserVoice && (
        <StatusBanner variant="warning">
          Your device does not have an offline Urdu voice pack installed. Switch back to <strong>Real AI Voice (Listen &amp; Download WAV)</strong> above for natural Urdu speech generation.
        </StatusBanner>
      )}

      {engine === 'studio' && studioAvailable === false && (
        <StatusBanner variant="warning">
          Server-side Studio TTS is not configured on this deployment. Switch to <strong>Browser Voice (Free Offline)</strong> for instant local playback.
        </StatusBanner>
      )}

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-sm font-medium text-slate-700 dark:text-slate-200">
            {isUrdu ? 'Urdu Text (اردو متن درج یا اپ لوڈ کریں)' : 'English Text'}
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,text/plain"
              onChange={(e) => void handleFileUpload(e)}
              className="hidden"
            />
            <button type="button" onClick={() => fileInputRef.current?.click()} className={btnSecondary}>
              <Upload className="w-4 h-4" /> Upload .txt
            </button>
            <button
              type="button"
              onClick={() => {
                setText('');
                setActiveChunk(0);
                stopBrowserPlayback();
                setStudioWavBlob(null);
              }}
              className={btnSecondary}
            >
              Clear
            </button>
          </div>
        </div>

        <textarea
          value={text}
          dir={isUrdu ? 'rtl' : 'ltr'}
          maxLength={MAX_CHARS}
          onChange={(e) => {
            setText(e.target.value);
            setActiveChunk(0);
          }}
          rows={10}
          placeholder={
            isUrdu
              ? 'یہاں 10,000 الفاظ یا اس سے زیادہ اردو متن پیسٹ کریں…'
              : 'Paste 10,000+ words of English text here or upload a .txt file…'
          }
          className={`w-full rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] p-4 text-base leading-relaxed text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none ${
            isUrdu ? 'text-right' : 'text-left'
          }`}
        />

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5" />
            <strong className="text-slate-700 dark:text-slate-200">{words.toLocaleString()}</strong> / {MAX_WORDS.toLocaleString()} words
          </span>
          <span>{chars.toLocaleString()} characters</span>
          <span>{activeChunks.length.toLocaleString()} chunk{activeChunks.length === 1 ? '' : 's'}</span>
          <span>Est. duration: ~{estMinutes} min</span>
        </div>
      </div>

      {words > MAX_WORDS && (
        <StatusBanner variant="error">
          Your text currently has {words.toLocaleString()} words, above the {MAX_WORDS.toLocaleString()}-word limit per run.
        </StatusBanner>
      )}

      {engine === 'browser' ? (
        <div className="space-y-4 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/70 dark:bg-[#0A101D] p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">Locale</label>
              <div className="relative">
                <select value={language} onChange={(e) => setLanguage(e.target.value)} className={selectCls}>
                  {isUrdu ? (
                    <>
                      <option value="ur-PK">Urdu (Pakistan · ur-PK)</option>
                      <option value="ur-IN">Urdu (India · ur-IN)</option>
                    </>
                  ) : (
                    <>
                      <option value="en-US">English (US · en-US)</option>
                      <option value="en-GB">English (UK · en-GB)</option>
                    </>
                  )}
                </select>
                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                  <ChevronDown className="w-5 h-5 stroke-[2.6]" aria-hidden="true" />
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">Device Voice</label>
              <div className="relative">
                <select
                  value={selectedVoiceUri}
                  onChange={(e) => setSelectedVoiceUri(e.target.value)}
                  className={selectCls}
                >
                  {sortedVoices.length === 0 && <option value="">Default system voice</option>}
                  {sortedVoices.map((v, idx) => (
                    <option key={`${v.voiceURI}::${v.lang}::${v.name}::${idx}`} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                  <ChevronDown className="w-5 h-5 stroke-[2.6]" aria-hidden="true" />
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                <span>Speed</span>
                <span className="tabular-nums font-mono">{rate.toFixed(1)}×</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.1}
                value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
                className="w-full accent-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                <span>Pitch</span>
                <span className="tabular-nums font-mono">{pitch.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={1.5}
                step={0.1}
                value={pitch}
                onChange={(e) => setPitch(Number(e.target.value))}
                className="w-full accent-blue-600"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button type="button" onClick={handleBrowserPlayPause} disabled={!browserChunks.length} className={btnPrimary}>
              {isSpeaking && !isPaused ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {isSpeaking && !isPaused ? 'Pause' : isPaused ? 'Resume' : 'Play All'}
            </button>
            <button type="button" onClick={stopBrowserPlayback} disabled={!isSpeaking} className={btnSecondary}>
              <Square className="w-4 h-4" /> Stop
            </button>
            <button
              type="button"
              onClick={() => handleJumpChunk(activeChunk - 1)}
              disabled={activeChunk <= 0}
              className={btnSecondary}
            >
              <SkipBack className="w-4 h-4" /> Prev
            </button>
            <button
              type="button"
              onClick={() => handleJumpChunk(activeChunk + 1)}
              disabled={activeChunk >= browserChunks.length - 1}
              className={btnSecondary}
            >
              Next <SkipForward className="w-4 h-4" />
            </button>
            <span className="ml-auto text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              Chunk {browserChunks.length ? activeChunk + 1 : 0} / {browserChunks.length}
            </span>
          </div>
        </div>
      ) : (
        <div className="space-y-4 rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/70 dark:bg-[#0A101D] p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">Locale</label>
              <div className="relative">
                <select value={language} onChange={(e) => setLanguage(e.target.value)} className={selectCls}>
                  {isUrdu ? (
                    <>
                      <option value="ur-PK">Urdu (Pakistan · ur-PK)</option>
                      <option value="ur-IN">Urdu (India · ur-IN)</option>
                    </>
                  ) : (
                    <>
                      <option value="en-US">English (US · en-US)</option>
                      <option value="en-GB">English (UK · en-GB)</option>
                    </>
                  )}
                </select>
                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                  <ChevronDown className="w-5 h-5 stroke-[2.6]" aria-hidden="true" />
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">Voice</label>
              <div className="relative">
                <select value={studioVoice} onChange={(e) => setStudioVoice(e.target.value)} className={selectCls}>
                  {STUDIO_VOICES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                  <ChevronDown className="w-5 h-5 stroke-[2.6]" aria-hidden="true" />
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">Speaking Style (optional)</label>
              <input
                type="text"
                maxLength={120}
                value={studioStyle}
                onChange={(e) => setStudioStyle(e.target.value)}
                placeholder="e.g. Warm news anchor, calm audiobook"
                className={`${inputCls} w-full`}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleStudioGenerate()}
              disabled={studioBusy || !studioChunks.length || words > MAX_WORDS}
              className={btnPrimary}
            >
              <Volume2 className="w-4 h-4" />
              {studioBusy
                ? `Generating ${Math.round(((studioProgress?.done ?? 0) / Math.max(1, studioProgress?.total ?? studioChunks.length)) * 100)}% (${studioProgress?.done ?? 0}/${studioProgress?.total ?? studioChunks.length})`
                : `Generate & Play Voice (${studioChunks.length} chunk${studioChunks.length === 1 ? '' : 's'})`}
            </button>
            {studioBusy && (
              <button type="button" onClick={() => abortRef.current?.abort()} className={btnSecondary}>
                Cancel
              </button>
            )}
          </div>

          {studioProgress && studioBusy && (
            <StatusBanner
              variant="info"
              title={`Converting text to ${isUrdu ? 'Urdu' : 'English'} audio…`}
              progress={Math.round((studioProgress.done / Math.max(1, studioProgress.total)) * 100)}
            >
              <span className="tabular-nums text-xs">
                Processed <strong>{studioProgress.done}</strong> of <strong>{studioProgress.total}</strong> chunks
              </span>
            </StatusBanner>
          )}

          {studioWavUrl && studioWavBlob && (
            <div className="space-y-3 rounded-lg border border-emerald-400/50 bg-white dark:bg-[#0D1424] p-4">
              <audio controls autoPlay src={studioWavUrl} className="w-full" />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  24 kHz clear natural audio · {formatBytes(studioWavBlob.size)}
                </span>
                <button
                  type="button"
                  onClick={() => triggerBlobDownload(studioWavBlob, `smarttools-${isUrdu ? 'urdu' : 'english'}-tts.wav`)}
                  className={btnPrimary}
                >
                  <Download className="w-4 h-4" /> Download WAV Audio
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {error && <StatusBanner variant="error">{error}</StatusBanner>}
      {statusMsg && <StatusBanner variant="success">{statusMsg}</StatusBanner>}

      {activeChunks.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Current Chunk Preview ({activeChunk + 1} of {activeChunks.length})
            </h3>
            {activeChunks.length > 1 && (
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={activeChunks.length}
                  value={activeChunk + 1}
                  onChange={(e) => handleJumpChunk((parseInt(e.target.value, 10) || 1) - 1)}
                  className="h-8 w-20 rounded-md border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] px-2 text-xs tabular-nums text-slate-900 dark:text-slate-100"
                  aria-label="Jump to chunk number"
                />
              </div>
            )}
          </div>
          <div
            dir={isUrdu ? 'rtl' : 'ltr'}
            className={`max-h-40 overflow-y-auto rounded-xl border border-blue-500/30 bg-blue-500/5 p-3.5 text-sm leading-relaxed text-slate-800 dark:text-slate-100 ${
              isUrdu ? 'text-right' : 'text-left'
            }`}
          >
            {activeChunks[activeChunk]}
          </div>
        </div>
      )}
    </div>
  );
}
