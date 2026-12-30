import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Film,
  Play,
  Plus,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { usePlatform } from '../../context/PlatformContext';
import type { ToolDefinition } from '../../types/tool';
import { parseVideoEmbed } from '../../utils/videoEmbed';

export function ToolTutorialSection({ tool }: { tool: ToolDefinition }) {
  const { getToolConfig, isAdmin, siteSettings } = usePlatform();
  const slug = tool.canonicalSlug || tool.slug;
  const config = getToolConfig(slug);
  const [expanded, setExpanded] = useState(false);

  const parsedVideo = config?.tutorialVideoUrl
    ? parseVideoEmbed(config.tutorialVideoUrl)
    : { kind: 'empty' as const };

  const hasLiveVideo = parsedVideo.kind === 'iframe' || parsedVideo.kind === 'video';

  if (!hasLiveVideo && !siteSettings.showQuickGuideWhenNoVideo && !isAdmin) {
    return null;
  }

  // Case 1: Custom tutorial video is configured by Admin
  if (hasLiveVideo && config) {
    const heading = config.tutorialTitle || `How to use ${tool.name}`;

    return (
      <section
        aria-label="Tutorial video"
        className="mb-6 rounded-2xl border border-amber-400/60 dark:border-amber-400/50 bg-gradient-to-br from-amber-50 via-white to-orange-50/60 dark:from-[#241b09] dark:via-[#161208] dark:to-[#1d1407] p-4 sm:p-5 shadow-[0_0_24px_rgba(245,158,11,0.18)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="icon-cube-3d inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 shadow-md">
              <Play className="w-5 h-5 fill-current ml-0.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  Tutorial Video
                </span>
                {config.tutorialDuration && (
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-amber-200/80">
                    · {config.tutorialDuration}
                  </span>
                )}
              </div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {heading}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <Link
                to={`/admin?edit=${encodeURIComponent(slug)}`}
                className="btn-3d-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-100"
              >
                <Film className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                Edit Video
              </Link>
            )}
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="btn-3d-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold text-white cursor-pointer"
            >
              {expanded ? (
                <>
                  <ChevronUp className="w-4 h-4" aria-hidden="true" />
                  Hide Video
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  Watch Tutorial
                </>
              )}
            </button>
          </div>
        </div>

        {expanded && (
          <div className="mt-4 space-y-3">
            <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-amber-400/40 bg-black shadow-lg">
              {parsedVideo.kind === 'iframe' ? (
                <iframe
                  src={parsedVideo.embedUrl}
                  title={heading}
                  className="absolute inset-0 h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              ) : (
                <video
                  src={parsedVideo.embedUrl}
                  controls
                  preload="metadata"
                  className="absolute inset-0 h-full w-full bg-black"
                >
                  Your browser does not support video playback.
                </video>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300">
              <p className="leading-relaxed max-w-3xl">
                {config.tutorialNote || `Follow the short walkthrough above to get the best results with ${tool.name}.`}
              </p>
              <a
                href={parsedVideo.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-300 hover:underline shrink-0"
              >
                Open source
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        )}
      </section>
    );
  }

  // Case 2: No video yet — show compact Quick Guide (and Admin shortcut if signed in as admin)
  return (
    <section
      aria-label="Quick tutorial guide"
      className="mb-6 rounded-2xl border border-emerald-400/45 dark:border-emerald-400/35 bg-gradient-to-br from-emerald-50/80 via-white to-teal-50/50 dark:from-[#0c211c] dark:via-[#0d141b] dark:to-[#0a1b19] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-400/30">
            <BookOpen className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Quick Guide · {tool.name}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300/85 truncate">
              3 fast steps to use this tool privately in your browser
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isAdmin && (
            <Link
              to={`/admin?edit=${encodeURIComponent(slug)}`}
              className="btn-3d-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add Tutorial Video
            </Link>
          )}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="btn-3d-secondary inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            {expanded ? 'Hide Steps' : 'How to Use'}
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <ol className="mt-4 grid gap-3 sm:grid-cols-3 text-xs">
          <li className="rounded-xl border border-slate-200/80 dark:border-emerald-400/20 bg-white/80 dark:bg-[#091316]/80 p-3">
            <span className="font-extrabold text-emerald-600 dark:text-emerald-400">1. Add Input</span>
            <p className="mt-1 text-slate-600 dark:text-slate-300 leading-relaxed">
              Upload your file or enter your text/numbers in the workspace below.
            </p>
          </li>
          <li className="rounded-xl border border-slate-200/80 dark:border-emerald-400/20 bg-white/80 dark:bg-[#091316]/80 p-3">
            <span className="font-extrabold text-emerald-600 dark:text-emerald-400">2. Adjust Options</span>
            <p className="mt-1 text-slate-600 dark:text-slate-300 leading-relaxed">
              Pick the output settings, format, or options that match your needs.
            </p>
          </li>
          <li className="rounded-xl border border-slate-200/80 dark:border-emerald-400/20 bg-white/80 dark:bg-[#091316]/80 p-3">
            <span className="font-extrabold text-emerald-600 dark:text-emerald-400">3. Export Result</span>
            <p className="mt-1 text-slate-600 dark:text-slate-300 leading-relaxed">
              Copy or download your result immediately — no account required.
            </p>
          </li>
        </ol>
      )}
    </section>
  );
}
