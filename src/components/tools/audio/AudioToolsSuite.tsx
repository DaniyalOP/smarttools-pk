import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatBytes, formatDuration, replaceFileExt, triggerBlobDownload } from '../../../utils/format';
import { encodeAudioBufferToWav, findPeakAmplitude } from '../../../utils/wavEncoder';
import { ComingSoonPanel } from '../../ui/ComingSoonPanel';
import { FileDropzone } from '../../ui/FileDropzone';
import { StatusBanner } from '../../ui/StatusBanner';
import { TextToSpeechTool } from './TextToSpeechTool';

const inputCls =
  'h-10 w-full rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] px-3 text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:border-blue-500 focus:outline-none';
const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-5 py-2.5 text-sm font-medium text-white transition-colors cursor-pointer whitespace-nowrap';

function useAudioUrl(blob: Blob | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) { setUrl(null); return; }
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}

async function decodeFile(file: File): Promise<AudioBuffer> {
  const ctx = new AudioContext();
  try {
    const buf = await file.arrayBuffer();
    return await ctx.decodeAudioData(buf);
  } finally {
    await ctx.close();
  }
}

// 1. Audio Format Information Viewer
function AudioInfoTool() {
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<{ label: string; value: string }[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const audioUrl = useAudioUrl(file);

  const onFile = async ([f]: File[]) => {
    setFile(f);
    setError(null);
    setInfo(null);
    try {
      const ab = await decodeFile(f);
      const peak = findPeakAmplitude(ab);
      const peakDb = peak > 0 ? `${(20 * Math.log10(peak)).toFixed(2)} dBFS` : '-∞ dBFS';
      const estBitrate = ab.duration > 0 ? `${Math.round((f.size * 8) / ab.duration / 1000)} kbps` : '—';
      setInfo([
        { label: 'File Name', value: f.name },
        { label: 'File Size', value: formatBytes(f.size) },
        { label: 'MIME Type', value: f.type || 'Unknown' },
        { label: 'Duration', value: `${formatDuration(ab.duration)} (${ab.duration.toFixed(2)} s)` },
        { label: 'Sample Rate', value: `${ab.sampleRate.toLocaleString()} Hz` },
        { label: 'Channels', value: ab.numberOfChannels === 1 ? '1 (Mono)' : ab.numberOfChannels === 2 ? '2 (Stereo)' : String(ab.numberOfChannels) },
        { label: 'Total Samples / Ch', value: ab.length.toLocaleString() },
        { label: 'Est. Average Bitrate', value: estBitrate },
        { label: 'Measured Peak Level', value: peakDb },
      ]);
    } catch {
      setError('Could not decode this audio format in your browser. Try MP3, WAV, OGG, or M4A.');
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone accept="audio/*" maxSizeMB={60} files={file ? [file] : []} onFiles={onFile} onRemoveFile={() => { setFile(null); setInfo(null); }} />
      {error && <StatusBanner variant="error">{error}</StatusBanner>}
      {audioUrl && <audio controls src={audioUrl} className="w-full" />}
      {info && (
        <dl className="divide-y divide-slate-200 dark:divide-[#1B263B] rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/50 dark:bg-[#0A101D]">
          {info.map((r) => (
            <div key={r.label} className="flex justify-between gap-4 px-4 py-2.5 text-sm">
              <dt className="text-slate-500">{r.label}</dt>
              <dd className="font-mono text-right text-slate-900 dark:text-slate-100 tabular-nums">{r.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

// 2. Audio Trimmer / Normalizer / MP3 to WAV
function AudioProcessTool({ mode }: { mode: 'trim' | 'normalize' | 'mp3-to-wav' }) {
  const [file, setFile] = useState<File | null>(null);
  const [decoded, setDecoded] = useState<AudioBuffer | null>(null);
  const [startSec, setStartSec] = useState(0);
  const [endSec, setEndSec] = useState(0);
  const [targetDb, setTargetDb] = useState(-1);
  const [busy, setBusy] = useState(false);
  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const outUrl = useAudioUrl(outputBlob);

  const onFile = async ([f]: File[]) => {
    setFile(f);
    setDecoded(null);
    setOutputBlob(null);
    setError(null);
    setNote(null);
    setBusy(true);
    try {
      const ab = await decodeFile(f);
      setDecoded(ab);
      setStartSec(0);
      setEndSec(Number(ab.duration.toFixed(2)));
    } catch {
      setError('This browser could not decode the uploaded audio file.');
    } finally {
      setBusy(false);
    }
  };

  const process = () => {
    if (!decoded || !file) return;
    setError(null);
    setNote(null);
    try {
      if (mode === 'trim') {
        if (endSec <= startSec || startSec < 0 || endSec > decoded.duration + 0.05) {
          setError(`Pick a valid range between 0 and ${decoded.duration.toFixed(2)} seconds.`);
          return;
        }
        const wav = encodeAudioBufferToWav(decoded, { startSec, endSec });
        setOutputBlob(wav);
        setNote(`Trimmed ${(endSec - startSec).toFixed(2)}s clip and encoded to 16-bit PCM WAV (${formatBytes(wav.size)}).`);
      } else if (mode === 'normalize') {
        const peak = findPeakAmplitude(decoded);
        if (peak <= 0) { setError('Audio appears silent; cannot normalize.'); return; }
        const targetLinear = Math.pow(10, targetDb / 20);
        const gain = targetLinear / peak;
        const wav = encodeAudioBufferToWav(decoded, { gain });
        setOutputBlob(wav);
        setNote(`Normalized peak from ${(20 * Math.log10(peak)).toFixed(2)} dBFS to ${targetDb.toFixed(1)} dBFS (gain ×${gain.toFixed(2)}).`);
      } else {
        const wav = encodeAudioBufferToWav(decoded);
        setOutputBlob(wav);
        setNote(`Decoded to uncompressed 16-bit PCM WAV (${decoded.sampleRate} Hz, ${decoded.numberOfChannels} ch, ${formatBytes(wav.size)}).`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Audio export failed.');
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone
        accept={mode === 'mp3-to-wav' ? 'audio/mpeg,.mp3,audio/*' : 'audio/*'}
        maxSizeMB={50}
        files={file ? [file] : []}
        onFiles={onFile}
        onRemoveFile={() => { setFile(null); setDecoded(null); setOutputBlob(null); setNote(null); }}
      />

      {busy && <StatusBanner variant="info">Decoding audio inside browser memory...</StatusBanner>}
      {error && <StatusBanner variant="error">{error}</StatusBanner>}

      {decoded && (
        <div className="space-y-4">
          <p className="text-xs text-slate-500 tabular-nums">
            Loaded: {formatDuration(decoded.duration)} · {decoded.sampleRate.toLocaleString()} Hz · {decoded.numberOfChannels} ch
          </p>

          {mode === 'trim' && (
            <div className="grid gap-4 sm:grid-cols-2 max-w-md">
              <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                Start (seconds)
                <input type="number" step="0.1" min={0} max={decoded.duration} value={startSec} onChange={(e) => setStartSec(Number(e.target.value))} className={inputCls} />
              </label>
              <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                End (seconds)
                <input type="number" step="0.1" min={0} max={decoded.duration} value={endSec} onChange={(e) => setEndSec(Number(e.target.value))} className={inputCls} />
              </label>
            </div>
          )}

          {mode === 'normalize' && (
            <label className="block max-w-xs space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
              Target Peak Ceiling: <span className="font-mono font-semibold">{targetDb} dBFS</span>
              <input type="range" min={-6} max={0} step={0.5} value={targetDb} onChange={(e) => setTargetDb(Number(e.target.value))} className="w-full accent-blue-600" />
            </label>
          )}

          <button type="button" onClick={process} className={btnPrimary}>
            {mode === 'trim' ? 'Trim & Encode WAV' : mode === 'normalize' ? 'Normalize & Encode WAV' : 'Convert to WAV'}
          </button>
        </div>
      )}

      {note && <StatusBanner variant="success">{note}</StatusBanner>}

      {outputBlob && outUrl && file && (
        <div className="space-y-4">
          <audio controls src={outUrl} className="w-full" />
          <button
            type="button"
            onClick={() => triggerBlobDownload(outputBlob, replaceFileExt(`${file.name.replace(/\.[^.]+$/, '')}-${mode}`, 'wav'))}
            className={btnPrimary}
          >
            <Download className="w-4 h-4" /> Download WAV ({formatBytes(outputBlob.size)})
          </button>
        </div>
      )}
    </div>
  );
}

export default function AudioToolsSuite({ slug }: { slug: string }) {
  switch (slug) {
    case 'audio-format-info-viewer':
      return <AudioInfoTool />;
    case 'audio-trimmer':
      return <AudioProcessTool mode="trim" />;
    case 'audio-volume-normalizer':
      return <AudioProcessTool mode="normalize" />;
    case 'mp3-to-wav':
      return <AudioProcessTool mode="mp3-to-wav" />;
    case 'wav-to-mp3':
      return (
        <ComingSoonPanel
          title="WAV to MP3"
          reason="Web browsers natively decode MP3 audio, but do not include a built-in MP3 encoder. We never claim a WAV file was converted to MP3 unless real MP3 encoding occurred."
          requirements={[
            'A WebAssembly MP3 encoder (such as LAME compiled to WASM or FFmpeg WASM), OR',
            'A backend transcoding endpoint with clear privacy consent.',
          ]}
          alternatives={[
            { label: 'MP3 to WAV', to: '/tools/mp3-to-wav' },
            { label: 'Audio Trimmer (WAV)', to: '/tools/audio-trimmer' },
            { label: 'Audio Volume Normalizer', to: '/tools/audio-volume-normalizer' },
          ]}
        />
      );
    case 'urdu-text-to-speech':
      return <TextToSpeechTool defaultLang="ur-PK" />;
    case 'english-text-to-speech':
      return <TextToSpeechTool defaultLang="en-US" />;
    default:
      return <AudioInfoTool />;
  }
}
