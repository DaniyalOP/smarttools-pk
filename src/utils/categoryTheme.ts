import type { CategorySlug } from '../types/tool';

export interface CategoryVisualTheme {
  iconBoxBg: string;
  iconShadow: string;
  countColor: string;
  cardBg: string;
  cardBorder: string;
  neonGlow: string;
  neonBottom: string;
}

export const CATEGORY_VISUALS: Record<CategorySlug, CategoryVisualTheme> = {
  'image-tools': {
    iconBoxBg: 'bg-gradient-to-br from-emerald-400 via-emerald-500 to-teal-600',
    iconShadow: '0 4px 0 #047857, 0 8px 16px -4px rgba(16,185,129,0.65), inset 0 1px 0 rgba(255,255,255,0.45)',
    countColor: 'text-emerald-600 dark:text-emerald-300',
    cardBg: 'bg-gradient-to-b from-emerald-50/90 to-white dark:from-[#0f2922] dark:to-[#0a1d19]',
    cardBorder: 'border-emerald-400/70 dark:border-emerald-400/55',
    neonGlow: 'rgba(16, 185, 129, 0.35)',
    neonBottom: '#059669',
  },
  'pdf-tools': {
    iconBoxBg: 'bg-gradient-to-br from-rose-400 via-rose-500 to-red-600',
    iconShadow: '0 4px 0 #be123c, 0 8px 16px -4px rgba(244,63,94,0.65), inset 0 1px 0 rgba(255,255,255,0.45)',
    countColor: 'text-rose-600 dark:text-rose-300',
    cardBg: 'bg-gradient-to-b from-rose-50/90 to-white dark:from-[#2b101b] dark:to-[#1d0b13]',
    cardBorder: 'border-rose-400/70 dark:border-rose-400/55',
    neonGlow: 'rgba(244, 63, 94, 0.35)',
    neonBottom: '#e11d48',
  },
  'text-tools': {
    iconBoxBg: 'bg-gradient-to-br from-sky-400 via-sky-500 to-blue-600',
    iconShadow: '0 4px 0 #0369a1, 0 8px 16px -4px rgba(14,165,233,0.65), inset 0 1px 0 rgba(255,255,255,0.45)',
    countColor: 'text-sky-600 dark:text-sky-300',
    cardBg: 'bg-gradient-to-b from-sky-50/90 to-white dark:from-[#0d2236] dark:to-[#091826]',
    cardBorder: 'border-sky-400/70 dark:border-sky-400/55',
    neonGlow: 'rgba(14, 165, 233, 0.35)',
    neonBottom: '#0284c7',
  },
  'developer-tools': {
    iconBoxBg: 'bg-gradient-to-br from-amber-400 via-amber-500 to-orange-600',
    iconShadow: '0 4px 0 #b45309, 0 8px 16px -4px rgba(245,158,11,0.65), inset 0 1px 0 rgba(255,255,255,0.5)',
    countColor: 'text-amber-600 dark:text-amber-300',
    cardBg: 'bg-gradient-to-b from-amber-50/90 to-white dark:from-[#2b1f0b] dark:to-[#1d1508]',
    cardBorder: 'border-amber-400/75 dark:border-amber-400/60',
    neonGlow: 'rgba(245, 158, 11, 0.35)',
    neonBottom: '#d97706',
  },
  'calculator-tools': {
    iconBoxBg: 'bg-gradient-to-br from-teal-400 via-teal-500 to-cyan-600',
    iconShadow: '0 4px 0 #0f766e, 0 8px 16px -4px rgba(20,184,166,0.65), inset 0 1px 0 rgba(255,255,255,0.45)',
    countColor: 'text-teal-600 dark:text-teal-300',
    cardBg: 'bg-gradient-to-b from-teal-50/90 to-white dark:from-[#0c2729] dark:to-[#081c1e]',
    cardBorder: 'border-teal-400/70 dark:border-teal-400/55',
    neonGlow: 'rgba(20, 184, 166, 0.35)',
    neonBottom: '#0d9488',
  },
  'unit-conversion': {
    iconBoxBg: 'bg-gradient-to-br from-cyan-400 via-cyan-500 to-sky-600',
    iconShadow: '0 4px 0 #0e7490, 0 8px 16px -4px rgba(6,182,212,0.65), inset 0 1px 0 rgba(255,255,255,0.45)',
    countColor: 'text-cyan-600 dark:text-cyan-300',
    cardBg: 'bg-gradient-to-b from-cyan-50/90 to-white dark:from-[#0b2530] dark:to-[#081a22]',
    cardBorder: 'border-cyan-400/75 dark:border-cyan-400/60',
    neonGlow: 'rgba(6, 182, 212, 0.38)',
    neonBottom: '#0891b2',
  },
  'color-tools': {
    iconBoxBg: 'bg-gradient-to-br from-orange-400 via-orange-500 to-pink-600',
    iconShadow: '0 4px 0 #c2410c, 0 8px 16px -4px rgba(249,115,22,0.65), inset 0 1px 0 rgba(255,255,255,0.45)',
    countColor: 'text-orange-600 dark:text-orange-300',
    cardBg: 'bg-gradient-to-b from-orange-50/90 to-white dark:from-[#2c170c] dark:to-[#1f1009]',
    cardBorder: 'border-orange-400/70 dark:border-orange-400/55',
    neonGlow: 'rgba(249, 115, 22, 0.35)',
    neonBottom: '#ea580c',
  },
  'generator-tools': {
    iconBoxBg: 'bg-gradient-to-br from-indigo-400 via-indigo-500 to-violet-600',
    iconShadow: '0 4px 0 #4338ca, 0 8px 16px -4px rgba(99,102,241,0.65), inset 0 1px 0 rgba(255,255,255,0.45)',
    countColor: 'text-indigo-600 dark:text-indigo-300',
    cardBg: 'bg-gradient-to-b from-indigo-50/90 to-white dark:from-[#181a38] dark:to-[#111227]',
    cardBorder: 'border-indigo-400/70 dark:border-indigo-400/55',
    neonGlow: 'rgba(99, 102, 241, 0.38)',
    neonBottom: '#4f46e5',
  },
  'seo-tools': {
    iconBoxBg: 'bg-gradient-to-br from-lime-400 via-emerald-500 to-green-600',
    iconShadow: '0 4px 0 #15803d, 0 8px 16px -4px rgba(132,204,22,0.6), inset 0 1px 0 rgba(255,255,255,0.45)',
    countColor: 'text-lime-600 dark:text-lime-300',
    cardBg: 'bg-gradient-to-b from-lime-50/90 to-white dark:from-[#16290e] dark:to-[#0f1d0a]',
    cardBorder: 'border-lime-400/75 dark:border-lime-400/55',
    neonGlow: 'rgba(132, 204, 22, 0.35)',
    neonBottom: '#65a30d',
  },
  'audio-tools': {
    iconBoxBg: 'bg-gradient-to-br from-fuchsia-400 via-purple-500 to-indigo-600',
    iconShadow: '0 4px 0 #7e22ce, 0 8px 16px -4px rgba(192,38,211,0.6), inset 0 1px 0 rgba(255,255,255,0.45)',
    countColor: 'text-purple-600 dark:text-fuchsia-300',
    cardBg: 'bg-gradient-to-b from-fuchsia-50/90 to-white dark:from-[#261133] dark:to-[#1a0b24]',
    cardBorder: 'border-fuchsia-400/70 dark:border-fuchsia-400/55',
    neonGlow: 'rgba(217, 70, 239, 0.36)',
    neonBottom: '#9333ea',
  },
  'video-tools': {
    iconBoxBg: 'bg-gradient-to-br from-pink-400 via-rose-500 to-purple-600',
    iconShadow: '0 4px 0 #be185d, 0 8px 16px -4px rgba(236,72,153,0.65), inset 0 1px 0 rgba(255,255,255,0.45)',
    countColor: 'text-pink-600 dark:text-pink-300',
    cardBg: 'bg-gradient-to-b from-pink-50/90 to-white dark:from-[#2d1025] dark:to-[#1f0b1a]',
    cardBorder: 'border-pink-400/70 dark:border-pink-400/55',
    neonGlow: 'rgba(236, 72, 153, 0.36)',
    neonBottom: '#db2777',
  },
  'file-tools': {
    iconBoxBg: 'bg-gradient-to-br from-blue-400 via-blue-500 to-indigo-600',
    iconShadow: '0 4px 0 #1d4ed8, 0 8px 16px -4px rgba(59,130,246,0.65), inset 0 1px 0 rgba(255,255,255,0.45)',
    countColor: 'text-blue-600 dark:text-blue-300',
    cardBg: 'bg-gradient-to-b from-blue-50/90 to-white dark:from-[#101e38] dark:to-[#0b1528]',
    cardBorder: 'border-blue-400/70 dark:border-blue-400/55',
    neonGlow: 'rgba(59, 130, 246, 0.38)',
    neonBottom: '#2563eb',
  },
  'data-tools': {
    iconBoxBg: 'bg-gradient-to-br from-cyan-400 via-teal-500 to-emerald-600',
    iconShadow: '0 4px 0 #0e7490, 0 8px 16px -4px rgba(6,182,212,0.65), inset 0 1px 0 rgba(255,255,255,0.45)',
    countColor: 'text-cyan-600 dark:text-cyan-300',
    cardBg: 'bg-gradient-to-b from-cyan-50/90 to-white dark:from-[#0b272e] dark:to-[#081b20]',
    cardBorder: 'border-cyan-400/75 dark:border-cyan-400/60',
    neonGlow: 'rgba(6, 182, 212, 0.42)',
    neonBottom: '#0891b2',
  },
  'finance': {
    iconBoxBg: 'bg-gradient-to-br from-emerald-400 via-green-500 to-teal-600',
    iconShadow: '0 4px 0 #047857, 0 8px 16px -4px rgba(16,185,129,0.68), inset 0 1px 0 rgba(255,255,255,0.45)',
    countColor: 'text-emerald-600 dark:text-emerald-300',
    cardBg: 'bg-gradient-to-b from-emerald-50/90 to-white dark:from-[#0c291f] dark:to-[#081d16]',
    cardBorder: 'border-emerald-400/75 dark:border-emerald-400/60',
    neonGlow: 'rgba(16, 185, 129, 0.42)',
    neonBottom: '#059669',
  },
  'ai-studio': {
    iconBoxBg: 'bg-gradient-to-br from-violet-400 via-purple-500 to-fuchsia-600',
    iconShadow: '0 4px 0 #6d28d9, 0 8px 16px -4px rgba(168,85,247,0.68), inset 0 1px 0 rgba(255,255,255,0.48)',
    countColor: 'text-violet-600 dark:text-fuchsia-300',
    cardBg: 'bg-gradient-to-b from-violet-50/90 to-white dark:from-[#21123b] dark:to-[#160c29]',
    cardBorder: 'border-violet-400/75 dark:border-fuchsia-400/60',
    neonGlow: 'rgba(168, 85, 247, 0.45)',
    neonBottom: '#9333ea',
  },
};

export function getCategoryVisual(slug: CategorySlug): CategoryVisualTheme {
  return CATEGORY_VISUALS[slug];
}
