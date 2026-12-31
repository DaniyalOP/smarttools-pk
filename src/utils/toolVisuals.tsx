import {
  AlignLeft,
  Archive,
  ArrowLeftRight,
  ArrowUpDown,
  AudioLines,
  Banknote,
  BarChart3,
  Binary,
  Braces,
  Calculator,
  Calendar,
  CaseSensitive,
  Clapperboard,
  Code2,
  Contrast,
  CopyMinus,
  Crop,
  Droplets,
  FileArchive,
  FileCode,
  FileCog,
  FileImage,
  FileLock2,
  FileMinus,
  FilePlus2,
  FileSearch,
  FileSpreadsheet,
  FileText,
  FileUser,
  Film,
  FlipHorizontal2,
  Gauge,
  GitCompare,
  Globe,
  HardDrive,
  Hash,
  Headphones,
  IdCard,
  ImageDown,
  ImagePlus,
  Images,
  Info,
  KeyRound,
  Landmark,
  Layers,
  LayoutGrid,
  Link2,
  Lock,
  type LucideIcon,
  Maximize2,
  Merge,
  MessageCircle,
  Mic,
  Minimize2,
  Music,
  Palette,
  PenTool,
  Percent,
  Pipette,
  QrCode,
  ReceiptText,
  RefreshCw,
  RotateCw,
  Ruler,
  Scale,
  ScanBarcode,
  Scissors,
  Search,
  ShieldCheck,
  Sparkles,
  Split,
  Stamp,
  SwatchBook,
  Tags,
  Terminal,
  Thermometer,
  Timer,
  Type,
  Unlock,
  Video,
  Volume2,
  Wallet,
  Wand2,
} from 'lucide-react';
import type { CategorySlug } from '../types/tool';

export interface ToolNeonPalette {
  iconBoxBg: string;
  iconShadow: string;
  cardBg: string;
  cardBorder: string;
  neonGlow: string;
  neonBottom: string;
}

const NEON_PALETTES: ToolNeonPalette[] = [
  {
    iconBoxBg: 'bg-gradient-to-br from-emerald-400 to-teal-600',
    iconShadow: '0 4px 0 #047857, 0 8px 16px -4px rgba(16,185,129,0.6), inset 0 1px 0 rgba(255,255,255,0.4)',
    cardBg: 'bg-gradient-to-b from-emerald-50/90 to-white dark:from-[#0f2922] dark:to-[#0a1d19]',
    cardBorder: 'border-emerald-400/75 dark:border-emerald-400/60',
    neonGlow: 'rgba(16, 185, 129, 0.36)',
    neonBottom: '#059669',
  },
  {
    iconBoxBg: 'bg-gradient-to-br from-sky-400 to-blue-600',
    iconShadow: '0 4px 0 #0369a1, 0 8px 16px -4px rgba(14,165,233,0.6), inset 0 1px 0 rgba(255,255,255,0.4)',
    cardBg: 'bg-gradient-to-b from-sky-50/90 to-white dark:from-[#0d2236] dark:to-[#091826]',
    cardBorder: 'border-sky-400/75 dark:border-sky-400/60',
    neonGlow: 'rgba(14, 165, 233, 0.36)',
    neonBottom: '#0284c7',
  },
  {
    iconBoxBg: 'bg-gradient-to-br from-fuchsia-400 via-purple-500 to-indigo-600',
    iconShadow: '0 4px 0 #7e22ce, 0 8px 16px -4px rgba(192,38,211,0.6), inset 0 1px 0 rgba(255,255,255,0.4)',
    cardBg: 'bg-gradient-to-b from-fuchsia-50/90 to-white dark:from-[#261133] dark:to-[#1a0b24]',
    cardBorder: 'border-fuchsia-400/75 dark:border-fuchsia-400/60',
    neonGlow: 'rgba(217, 70, 239, 0.36)',
    neonBottom: '#9333ea',
  },
  {
    iconBoxBg: 'bg-gradient-to-br from-amber-400 to-orange-500',
    iconShadow: '0 4px 0 #b45309, 0 8px 16px -4px rgba(245,158,11,0.6), inset 0 1px 0 rgba(255,255,255,0.45)',
    cardBg: 'bg-gradient-to-b from-amber-50/90 to-white dark:from-[#2b1f0b] dark:to-[#1d1508]',
    cardBorder: 'border-amber-400/75 dark:border-amber-400/60',
    neonGlow: 'rgba(245, 158, 11, 0.36)',
    neonBottom: '#d97706',
  },
  {
    iconBoxBg: 'bg-gradient-to-br from-rose-400 to-pink-600',
    iconShadow: '0 4px 0 #be123c, 0 8px 16px -4px rgba(244,63,94,0.6), inset 0 1px 0 rgba(255,255,255,0.4)',
    cardBg: 'bg-gradient-to-b from-rose-50/90 to-white dark:from-[#2b101b] dark:to-[#1d0b13]',
    cardBorder: 'border-rose-400/75 dark:border-rose-400/60',
    neonGlow: 'rgba(244, 63, 94, 0.36)',
    neonBottom: '#e11d48',
  },
  {
    iconBoxBg: 'bg-gradient-to-br from-cyan-400 to-teal-500',
    iconShadow: '0 4px 0 #0e7490, 0 8px 16px -4px rgba(6,182,212,0.6), inset 0 1px 0 rgba(255,255,255,0.4)',
    cardBg: 'bg-gradient-to-b from-cyan-50/90 to-white dark:from-[#0c262e] dark:to-[#081a21]',
    cardBorder: 'border-cyan-400/75 dark:border-cyan-400/60',
    neonGlow: 'rgba(6, 182, 212, 0.36)',
    neonBottom: '#0891b2',
  },
  {
    iconBoxBg: 'bg-gradient-to-br from-violet-400 to-indigo-600',
    iconShadow: '0 4px 0 #4338ca, 0 8px 16px -4px rgba(139,92,246,0.6), inset 0 1px 0 rgba(255,255,255,0.4)',
    cardBg: 'bg-gradient-to-b from-violet-50/90 to-white dark:from-[#1d1438] dark:to-[#130d26]',
    cardBorder: 'border-violet-400/75 dark:border-violet-400/60',
    neonGlow: 'rgba(139, 92, 246, 0.36)',
    neonBottom: '#7c3aed',
  },
  {
    iconBoxBg: 'bg-gradient-to-br from-orange-400 to-red-500',
    iconShadow: '0 4px 0 #c2410c, 0 8px 16px -4px rgba(249,115,22,0.6), inset 0 1px 0 rgba(255,255,255,0.4)',
    cardBg: 'bg-gradient-to-b from-orange-50/90 to-white dark:from-[#2b170b] dark:to-[#1f1007]',
    cardBorder: 'border-orange-400/75 dark:border-orange-400/60',
    neonGlow: 'rgba(249, 115, 22, 0.36)',
    neonBottom: '#ea580c',
  },
];

// Exact slug -> matching tool icon map
const EXACT_TOOL_ICON: Record<string, LucideIcon> = {
  // Image tools
  'jpg-to-png': ArrowLeftRight,
  'png-to-jpg': RefreshCw,
  'webp-to-jpg': FileImage,
  'jpg-to-webp': ImagePlus,
  'png-to-webp': Layers,
  'image-compressor': Minimize2,
  'image-resizer': Maximize2,
  'multiple-image-resizer': Images,
  'image-cropper': Crop,
  'image-rotator': RotateCw,
  'image-flipper': FlipHorizontal2,
  'image-to-base64': Binary,
  'base64-to-image': FileCode,
  'image-color-picker': Pipette,
  'image-metadata-viewer': Info,
  'image-blur-tool': Droplets,
  'image-watermark-tool': Stamp,
  'image-grayscale': Contrast,
  'image-converter': ImageDown,
  'image-background-remover': Scissors,
  'image-object-remover': Wand2,

  // Pro everyday tools
  'invoice-generator': ReceiptText,
  'resume-builder': FileUser,
  'signature-maker': PenTool,
  'passport-photo-maker': IdCard,
  'salary-zakat-calculator': Landmark,
  'loan-emi-calculator': Banknote,
  'whatsapp-link-generator': MessageCircle,
  'social-media-resizer': LayoutGrid,

  // PDF tools
  'pdf-merge': Merge,
  'pdf-split': Split,
  'pdf-compress': Minimize2,
  'pdf-to-jpg': FileImage,
  'jpg-to-pdf': FilePlus2,
  'pdf-page-extractor': FileMinus,
  'pdf-rotate': RotateCw,
  'pdf-page-organizer': Layers,
  'pdf-metadata-viewer': FileSearch,
  'pdf-password-protection': FileLock2,
  'pdf-unlock': Unlock,

  // Text tools
  'word-counter': Hash,
  'character-counter': Type,
  'sentence-counter': AlignLeft,
  'case-converter': CaseSensitive,
  'uppercase-converter': Type,
  'lowercase-converter': Type,
  'remove-extra-spaces': Sparkles,
  'text-reverser': ArrowLeftRight,
  'text-sorter': ArrowUpDown,
  'duplicate-line-remover': CopyMinus,
  'find-and-replace': Search,
  'text-diff-checker': GitCompare,
  'lorem-ipsum-generator': FileText,
  'slug-generator': Link2,
  'text-to-base64': Binary,
  'base64-to-text': FileCode,

  // Audio & TTS
  'urdu-text-to-speech': Volume2,
  'english-text-to-speech': Mic,
};

function hashSlug(slug: string): number {
  let h = 2166136261;
  for (let i = 0; i < slug.length; i++) {
    h ^= slug.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getToolIcon(slug: string, category: CategorySlug): LucideIcon {
  if (EXACT_TOOL_ICON[slug]) return EXACT_TOOL_ICON[slug];

  const s = slug.toLowerCase();
  // Keyword-based smart matching
  if (s.includes('qr')) return QrCode;
  if (s.includes('barcode')) return ScanBarcode;
  if (s.includes('password') || s.includes('uuid') || s.includes('token') || s.includes('hash') || s.includes('encrypt')) return KeyRound;
  if (s.includes('lock')) return Lock;
  if (s.includes('unlock')) return Unlock;
  if (s.includes('crop')) return Crop;
  if (s.includes('rotate')) return RotateCw;
  if (s.includes('flip')) return FlipHorizontal2;
  if (s.includes('resize')) return Maximize2;
  if (s.includes('compress') || s.includes('minif')) return Minimize2;
  if (s.includes('merge') || s.includes('join')) return Merge;
  if (s.includes('split') || s.includes('cut') || s.includes('trim')) return Split;
  if (s.includes('blur')) return Droplets;
  if (s.includes('watermark')) return Stamp;
  if (s.includes('color') || s.includes('hex') || s.includes('rgb') || s.includes('hsl')) return Palette;
  if (s.includes('palette') || s.includes('gradient')) return SwatchBook;
  if (s.includes('picker') || s.includes('eyedrop')) return Pipette;
  if (s.includes('json') || s.includes('xml')) return Braces;
  if (s.includes('html') || s.includes('css') || s.includes('js') || s.includes('code') || s.includes('regex')) return Code2;
  if (s.includes('url') || s.includes('slug') || s.includes('link')) return Link2;
  if (s.includes('validat') || s.includes('check')) return ShieldCheck;
  if (s.includes('base64') || s.includes('binary')) return Binary;
  if (s.includes('tax') || s.includes('zakat') || s.includes('bank')) return Landmark;
  if (s.includes('loan') || s.includes('emi') || s.includes('interest') || s.includes('currency') || s.includes('salary')) return Wallet;
  if (s.includes('percent') || s.includes('discount') || s.includes('tip')) return Percent;
  if (s.includes('age') || s.includes('date') || s.includes('day')) return Calendar;
  if (s.includes('time') || s.includes('timer') || s.includes('stopwatch')) return Timer;
  if (s.includes('temp') || s.includes('celsius') || s.includes('fahrenheit')) return Thermometer;
  if (s.includes('weight') || s.includes('mass') || s.includes('bmi')) return Scale;
  if (s.includes('length') || s.includes('area') || s.includes('distance') || s.includes('unit')) return Ruler;
  if (s.includes('speed') || s.includes('pressure') || s.includes('power')) return Gauge;
  if (s.includes('speech') || s.includes('voice') || s.includes('tts')) return Volume2;
  if (s.includes('mp3') || s.includes('music')) return Music;
  if (s.includes('audio') || s.includes('sound') || s.includes('wave')) return AudioLines;
  if (s.includes('record') || s.includes('mic')) return Mic;
  if (s.includes('video') || s.includes('mp4')) return Video;
  if (s.includes('gif') || s.includes('clip') || s.includes('frame')) return Clapperboard;
  if (s.includes('meta') || s.includes('tag') || s.includes('keyword')) return Tags;
  if (s.includes('seo') || s.includes('sitemap') || s.includes('robots') || s.includes('domain')) return Globe;
  if (s.includes('chart') || s.includes('stat') || s.includes('score')) return BarChart3;
  if (s.includes('shadow')) return Contrast;
  if (s.includes('data-cleaner') || s.includes('smart-data') || s.includes('csv') || s.includes('excel') || s.includes('table')) return FileSpreadsheet;
  if (s.includes('zip') || s.includes('archive')) return FileArchive;
  if (s.includes('byte') || s.includes('storage') || s.includes('size')) return HardDrive;

  // Category fallback
  switch (category) {
    case 'image-tools': return FileImage;
    case 'pdf-tools': return FileText;
    case 'text-tools': return Type;
    case 'developer-tools': return Terminal;
    case 'calculator-tools': return Calculator;
    case 'unit-conversion': return Ruler;
    case 'color-tools': return Palette;
    case 'generator-tools': return Sparkles;
    case 'seo-tools': return Globe;
    case 'audio-tools': return Headphones;
    case 'video-tools': return Film;
    case 'file-tools': return Archive;
    case 'data-tools': return FileSpreadsheet;
    case 'ai-studio': return Sparkles;
    default: return FileCog;
  }
}

export function getToolNeonPalette(slug: string): ToolNeonPalette {
  return NEON_PALETTES[hashSlug(slug) % NEON_PALETTES.length];
}
