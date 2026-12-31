import { Download } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatBytes, formatDuration, replaceFileExt, triggerBlobDownload } from '../../../utils/format';
import { encodeFramesToGif } from '../../../utils/gifEncoder';
import { ComingSoonPanel } from '../../ui/ComingSoonPanel';
import { FileDropzone } from '../../ui/FileDropzone';
import { StatusBanner } from '../../ui/StatusBanner';

const inputCls =
  'h-10 w-full rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] px-3 text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:border-blue-500 focus:outline-none';
const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-5 py-2.5 text-sm font-medium text-white transition-colors cursor-pointer whitespace-nowrap';

function useMediaUrl(blob: Blob | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) { setUrl(null); return; }
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}

// 1. Video Metadata Viewer
function VideoMetadataTool() {
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<{ label: string; value: string }[] | null>(null);
  const url = useMediaUrl(file);

  return (
    <div className="space-y-6">
      <FileDropzone accept="video/*" maxSizeMB={200} files={file ? [file] : []} onFiles={([f]) => { setFile(f); setRows(null); }} onRemoveFile={() => { setFile(null); setRows(null); }} />
      {url && file && (
        <video
          controls
          src={url}
          className="w-full max-h-80 rounded-xl bg-black"
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
            const g = gcd(v.videoWidth || 1, v.videoHeight || 1);
            const bitrate = v.duration > 0 ? `${Math.round((file.size * 8) / v.duration / 1000)} kbps` : '—';
            setRows([
              { label: 'File Name', value: file.name },
              { label: 'File Size', value: formatBytes(file.size) },
              { label: 'MIME Type', value: file.type || 'Unknown' },
              { label: 'Resolution', value: `${v.videoWidth} × ${v.videoHeight} px` },
              { label: 'Aspect Ratio', value: `${Math.round(v.videoWidth / g)}:${Math.round(v.videoHeight / g)}` },
              { label: 'Duration', value: `${formatDuration(v.duration)} (${v.duration.toFixed(2)} s)` },
              { label: 'Est. Average Bitrate', value: bitrate },
            ]);
          }}
        />
      )}
      {rows && (
        <dl className="divide-y divide-slate-200 dark:divide-[#1B263B] rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/50 dark:bg-[#0A101D]">
          {rows.map((r) => (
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

// 2. Video Thumbnail Extractor
function VideoThumbnailTool() {
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<'image/png' | 'image/jpeg'>('image/png');
  const [thumbBlob, setThumbBlob] = useState<Blob | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const url = useMediaUrl(file);
  const thumbUrl = useMediaUrl(thumbBlob);

  const capture = () => {
    const v = videoRef.current;
    if (!v || v.videoWidth === 0) return;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((b) => { if (b) setThumbBlob(b); }, format, 0.92);
  };

  return (
    <div className="space-y-6">
      <FileDropzone accept="video/*" maxSizeMB={200} files={file ? [file] : []} onFiles={([f]) => { setFile(f); setThumbBlob(null); }} onRemoveFile={() => { setFile(null); setThumbBlob(null); }} />
      {url && (
        <div className="space-y-4">
          <video ref={videoRef} controls src={url} className="w-full max-h-80 rounded-xl bg-black" />
          <div className="flex flex-wrap items-center gap-3">
            <select value={format} onChange={(e) => setFormat(e.target.value as typeof format)} className={`${inputCls} w-36`}>
              <option value="image/png">PNG</option>
              <option value="image/jpeg">JPG</option>
            </select>
            <button type="button" onClick={capture} className={btnPrimary}>Capture Current Frame</button>
          </div>
        </div>
      )}
      {thumbBlob && thumbUrl && file && (
        <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-[#1B263B]">
          <img src={thumbUrl} alt="Captured video frame" loading="lazy" decoding="async" className="max-h-72 rounded-xl border border-slate-200 dark:border-[#1B263B]" />
          <button
            type="button"
            onClick={() => triggerBlobDownload(thumbBlob, replaceFileExt(`${file.name.replace(/\.[^.]+$/, '')}-thumb`, format === 'image/png' ? 'png' : 'jpg'))}
            className={btnPrimary}
          >
            <Download className="w-4 h-4" /> Download Thumbnail ({formatBytes(thumbBlob.size)})
          </button>
        </div>
      )}
    </div>
  );
}

// 3. Video to GIF (pure TS GIF89a encoder)
function VideoToGifTool() {
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState(0);
  const [startSec, setStartSec] = useState(0);
  const [clipSec, setClipSec] = useState(3);
  const [fps, setFps] = useState(8);
  const [width, setWidth] = useState(360);
  const [progress, setProgress] = useState<string | null>(null);
  const [gifBlob, setGifBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const url = useMediaUrl(file);
  const gifUrl = useMediaUrl(gifBlob);

  const convert = async () => {
    if (!url) return;
    setError(null);
    setGifBlob(null);
    setProgress('Loading video frames...');
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.src = url;
    try {
      await new Promise<void>((res, rej) => {
        video.onloadeddata = () => res();
        video.onerror = () => rej(new Error('Could not decode video.'));
      });
      const safeStart = Math.max(0, Math.min(startSec, Math.max(0, video.duration - 0.5)));
      const safeLen = Math.max(0.5, Math.min(clipSec, 10, video.duration - safeStart));
      const totalFrames = Math.max(2, Math.floor(safeLen * fps));
      const ratio = video.videoHeight / video.videoWidth;
      const outW = Math.min(480, Math.max(160, width));
      const outH = Math.max(90, Math.round(outW * ratio));

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Canvas unavailable.');

      const frames: ImageData[] = [];
      for (let i = 0; i < totalFrames; i++) {
        setProgress(`Sampling frame ${i + 1} of ${totalFrames}...`);
        const t = safeStart + i / fps;
        video.currentTime = t;
        await new Promise<void>((res) => {
          video.onseeked = () => res();
        });
        ctx.drawImage(video, 0, 0, outW, outH);
        frames.push(ctx.getImageData(0, 0, outW, outH));
      }
      setProgress('Encoding GIF89a...');
      const blob = encodeFramesToGif(frames, 1000 / fps);
      setGifBlob(blob);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'GIF conversion failed.');
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone accept="video/*" maxSizeMB={50} files={file ? [file] : []} onFiles={([f]) => { setFile(f); setGifBlob(null); }} onRemoveFile={() => { setFile(null); setGifBlob(null); }} />
      {url && (
        <div className="space-y-4">
          <video controls src={url} onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)} className="w-full max-h-64 rounded-xl bg-black" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">Start (s)<input type="number" step="0.5" min={0} max={duration} value={startSec} onChange={(e) => setStartSec(Number(e.target.value))} className={inputCls} /></label>
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">Clip Length (s, max 10)<input type="number" step="0.5" min={0.5} max={10} value={clipSec} onChange={(e) => setClipSec(Number(e.target.value))} className={inputCls} /></label>
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">FPS (4–12)<input type="number" min={4} max={12} value={fps} onChange={(e) => setFps(Number(e.target.value))} className={inputCls} /></label>
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">Width (px)<input type="number" min={160} max={480} step={20} value={width} onChange={(e) => setWidth(Number(e.target.value))} className={inputCls} /></label>
          </div>
          <button type="button" onClick={convert} disabled={!!progress} className={btnPrimary}>
            {progress || 'Convert Segment to GIF'}
          </button>
        </div>
      )}
      {error && <StatusBanner variant="error">{error}</StatusBanner>}
      {gifBlob && gifUrl && file && (
        <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-[#1B263B]">
          <StatusBanner variant="success">Animated GIF created ({formatBytes(gifBlob.size)}).</StatusBanner>
          <img src={gifUrl} alt="Generated animated GIF" loading="lazy" decoding="async" className="max-h-72 rounded-xl border border-slate-200 dark:border-[#1B263B]" />
          <button type="button" onClick={() => triggerBlobDownload(gifBlob, replaceFileExt(file.name, 'gif'))} className={btnPrimary}>
            <Download className="w-4 h-4" /> Download GIF
          </button>
        </div>
      )}
    </div>
  );
}

// 4. Video Trimmer (MediaRecorder)
function VideoTrimmerTool() {
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState(0);
  const [startSec, setStartSec] = useState(0);
  const [endSec, setEndSec] = useState(5);
  const [busy, setBusy] = useState(false);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const url = useMediaUrl(file);
  const outUrl = useMediaUrl(outBlob);

  const trim = async () => {
    if (!url) return;
    if (typeof MediaRecorder === 'undefined') {
      setError('Your browser does not support MediaRecorder.');
      return;
    }
    setError(null);
    setOutBlob(null);
    setBusy(true);
    try {
      const video = document.createElement('video');
      video.src = url;
      video.muted = false;
      video.playsInline = true;
      await new Promise<void>((res, rej) => {
        video.onloadedmetadata = () => res();
        video.onerror = () => rej(new Error('Could not load video.'));
      });
      const s = Math.max(0, Math.min(startSec, video.duration - 0.5));
      const e = Math.max(s + 0.5, Math.min(endSec, video.duration));

      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable.');

      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => { if (ev.data.size > 0) chunks.push(ev.data); };

      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
      });

      video.currentTime = s;
      await new Promise<void>((res) => { video.onseeked = () => res(); });

      recorder.start();
      await video.play();

      const draw = () => {
        if (video.currentTime >= e || video.ended || video.paused) {
          video.pause();
          recorder.stop();
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        requestAnimationFrame(draw);
      };
      draw();

      const blob = await done;
      setOutBlob(blob);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Browser video trimming failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone accept="video/*" maxSizeMB={60} files={file ? [file] : []} onFiles={([f]) => { setFile(f); setOutBlob(null); }} onRemoveFile={() => { setFile(null); setOutBlob(null); }} />
      {url && (
        <div className="space-y-4">
          <video controls src={url} onLoadedMetadata={(e) => { setDuration(e.currentTarget.duration); setEndSec(Math.min(5, Number(e.currentTarget.duration.toFixed(1)))); }} className="w-full max-h-64 rounded-xl bg-black" />
          <div className="grid gap-4 sm:grid-cols-2 max-w-md">
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">Start (s)<input type="number" step="0.5" min={0} max={duration} value={startSec} onChange={(e) => setStartSec(Number(e.target.value))} className={inputCls} /></label>
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">End (s)<input type="number" step="0.5" min={0} max={duration} value={endSec} onChange={(e) => setEndSec(Number(e.target.value))} className={inputCls} /></label>
          </div>
          <button type="button" onClick={trim} disabled={busy} className={btnPrimary}>
            {busy ? 'Recording segment in real time...' : 'Trim Clip to WebM (Muted)'}
          </button>
        </div>
      )}
      {error && <StatusBanner variant="error">{error}</StatusBanner>}
      {outBlob && outUrl && file && (
        <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-[#1B263B]">
          <StatusBanner variant="success">Trimmed WebM clip ready ({formatBytes(outBlob.size)}).</StatusBanner>
          <video controls src={outUrl} className="w-full max-h-72 rounded-xl bg-black" />
          <button type="button" onClick={() => triggerBlobDownload(outBlob, replaceFileExt(`${file.name.replace(/\.[^.]+$/, '')}-trimmed`, 'webm'))} className={btnPrimary}>
            <Download className="w-4 h-4" /> Download WebM
          </button>
        </div>
      )}
    </div>
  );
}

// 5. GIF to Video (ImageDecoder + MediaRecorder with graceful fallback)
function GifToVideoTool() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const outUrl = useMediaUrl(outBlob);

  const supported = typeof window !== 'undefined' && 'ImageDecoder' in window && typeof MediaRecorder !== 'undefined';

  const convert = async () => {
    if (!file || !supported) return;
    setBusy(true);
    setError(null);
    setOutBlob(null);
    try {
      const ImgDec = (window as unknown as { ImageDecoder: new (init: { data: BufferSource; type: string }) => { tracks: { ready: Promise<void>; selectedTrack?: { frameCount: number } }; decode: (opts: { frameIndex: number }) => Promise<{ image: VideoFrame & { duration?: number } }>; close: () => void } }).ImageDecoder;
      const decoder = new ImgDec({ data: await file.arrayBuffer(), type: 'image/gif' });
      await decoder.tracks.ready;
      const frameCount = decoder.tracks.selectedTrack?.frameCount ?? 0;
      if (frameCount === 0) throw new Error('No animation frames found in this GIF.');

      const first = await decoder.decode({ frameIndex: 0 });
      const canvas = document.createElement('canvas');
      canvas.width = first.image.displayWidth;
      canvas.height = first.image.displayHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable.');
      first.image.close();

      const stream = canvas.captureStream(30);
      const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => { if (ev.data.size > 0) chunks.push(ev.data); };
      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
      });

      recorder.start();
      for (let i = 0; i < Math.min(frameCount, 240); i++) {
        const res = await decoder.decode({ frameIndex: i });
        ctx.drawImage(res.image, 0, 0);
        const waitMs = Math.max(20, (res.image.duration ?? 100000) / 1000);
        res.image.close();
        await new Promise((r) => setTimeout(r, waitMs));
      }
      recorder.stop();
      decoder.close();
      setOutBlob(await done);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'GIF to WebM conversion failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {!supported && (
        <StatusBanner variant="warning" title="Browser API not available">
          Your current browser does not expose the ImageDecoder API required for true frame-by-frame GIF to WebM encoding. Try Chrome or Edge desktop, or use a server-side FFmpeg workflow.
        </StatusBanner>
      )}
      <FileDropzone accept="image/gif,.gif" maxSizeMB={25} files={file ? [file] : []} onFiles={([f]) => { setFile(f); setOutBlob(null); }} onRemoveFile={() => { setFile(null); setOutBlob(null); }} />
      {file && supported && (
        <button type="button" onClick={convert} disabled={busy} className={btnPrimary}>
          {busy ? 'Encoding GIF frames to WebM...' : 'Convert GIF to WebM Video'}
        </button>
      )}
      {error && <StatusBanner variant="error">{error}</StatusBanner>}
      {outBlob && outUrl && file && (
        <div className="space-y-4">
          <StatusBanner variant="success">Converted to WebM ({formatBytes(outBlob.size)}).</StatusBanner>
          <video controls src={outUrl} className="max-h-72 rounded-xl bg-black" />
          <button type="button" onClick={() => triggerBlobDownload(outBlob, replaceFileExt(file.name, 'webm'))} className={btnPrimary}>
            <Download className="w-4 h-4" /> Download WebM
          </button>
        </div>
      )}
    </div>
  );
}

export default function VideoToolsSuite({ slug }: { slug: string }) {
  switch (slug) {
    case 'video-metadata-viewer':
      return <VideoMetadataTool />;
    case 'video-thumbnail-extractor':
      return <VideoThumbnailTool />;
    case 'video-to-gif':
      return <VideoToGifTool />;
    case 'video-trimmer':
      return <VideoTrimmerTool />;
    case 'gif-to-video':
      return <GifToVideoTool />;
    case 'video-compressor':
      return (
        <ComingSoonPanel
          title="Video Compressor"
          reason="Controllable bitrate/CRF MP4 compression (H.264/HEVC) cannot be performed reliably with plain browser APIs. We mark this Coming Soon instead of faking compression."
          requirements={[
            'FFmpeg WebAssembly configured with Cross-Origin Opener/Embedder headers (COOP/COEP), OR',
            'A dedicated backend encoding service using FFmpeg.',
          ]}
          alternatives={[
            { label: 'Video Metadata Viewer', to: '/tools/video-metadata-viewer' },
            { label: 'Video Thumbnail Extractor', to: '/tools/video-thumbnail-extractor' },
            { label: 'Video to GIF', to: '/tools/video-to-gif' },
          ]}
        />
      );
    default:
      return <VideoMetadataTool />;
  }
}
