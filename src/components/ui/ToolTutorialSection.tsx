import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Pencil,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { usePlatform } from '../../context/PlatformContext';
import type { ToolDefinition } from '../../types/tool';

interface GuideContent {
  steps: { title: string; detail: string }[];
  tip: string;
}

function buildDetailedGuide(tool: ToolDefinition): GuideContent {
  const name = tool.name;
  const maxSize = tool.maxFileSizeMB ? ` (up to ${tool.maxFileSizeMB} MB)` : '';

  switch (tool.category) {
    case 'image-tools':
      return {
        steps: [
          {
            title: 'Upload Your Image',
            detail: `Select or drop your photo into ${name}${maxSize}. High-resolution images work smoothly inside your browser.`,
          },
          {
            title: 'Fine-Tune Output Settings',
            detail: 'Adjust quality, format, dimensions, or background/brush controls until the live preview looks sharp.',
          },
          {
            title: 'Preview & Check Details',
            detail: 'Review the processed result before exporting to confirm edges, clarity, and final file size.',
          },
          {
            title: 'Download Instantly',
            detail: 'Save the finished image directly to your phone or laptop — your photos stay completely private on your device.',
          },
        ],
        tip: 'For smaller web or WhatsApp sharing sizes, try WEBP or JPG at 75–85% quality; for transparent graphics or sharp logos, stick with PNG.',
      };

    case 'pdf-tools':
      return {
        steps: [
          {
            title: 'Select Your PDF File(s)',
            detail: `Load one or more PDF documents into ${name}${maxSize}. All pages are processed locally in browser memory.`,
          },
          {
            title: 'Choose Page or Layout Options',
            detail: 'Configure page order, ranges, orientation, or compression settings as needed for your document.',
          },
          {
            title: 'Process the Document',
            detail: 'Run the conversion or merge action and wait a moment while pages are assembled cleanly.',
          },
          {
            title: 'Save Your Final PDF',
            detail: 'Download the ready-to-print or ready-to-share PDF file with zero watermarks or forced sign-ups.',
          },
        ],
        tip: 'Always double-check page order and legibility before sending official documents, CVs, or invoices.',
      };

    case 'audio-tools':
      return {
        steps: [
          {
            title: 'Enter Text or Add Audio',
            detail: `Paste your text (or upload a .txt / audio file) into ${name}. Long scripts are handled in automatic chunks.`,
          },
          {
            title: 'Pick Voice & Language Settings',
            detail: 'Select your preferred language locale, voice character, and optional speaking style or playback settings.',
          },
          {
            title: 'Generate & Listen First',
            detail: 'Click Generate & Play to hear the complete natural audio right in the built-in player.',
          },
          {
            title: 'Download Your Audio File',
            detail: 'Save the crisp WAV audio file to use in videos, voiceovers, study notes, or offline listening.',
          },
        ],
        tip: 'For very long texts (5,000–25,000 words), keep punctuation clean (full stops and Urdu ختمہ "۔") for the most natural pauses.',
      };

    case 'calculator-tools':
      return {
        steps: [
          {
            title: 'Enter Your Exact Numbers',
            detail: `Fill in the required fields for ${name} using your real salary, price, loan, or target figures.`,
          },
          {
            title: 'Select Rate, Tax or Duration',
            detail: 'Adjust percentage rates, tenure, currency, or applicable exemption options carefully.',
          },
          {
            title: 'Compare Live Breakdown',
            detail: 'Review the instant totals, monthly breakdowns, and percentage shares displayed automatically.',
          },
          {
            title: 'Test What-If Scenarios',
            detail: 'Change any figure slightly to compare options and make smarter financial or planning decisions.',
          },
        ],
        tip: 'Use the breakdown values as a fast planning estimate and confirm official tax or banking rules before final filing.',
      };

    case 'text-tools':
      return {
        steps: [
          {
            title: 'Paste or Type Your Text',
            detail: `Drop any paragraph, article, code snippet, or list into the ${name} editor box.`,
          },
          {
            title: 'Choose Transformation Mode',
            detail: 'Pick your desired formatting, counting, sorting, cleanup, or conversion option.',
          },
          {
            title: 'Review Updated Output',
            detail: 'Check the formatted result and stats instantly as changes update in real time.',
          },
          {
            title: 'Copy or Export Clean Text',
            detail: 'Use one-click Copy or Download to paste the finished result into Docs, emails, or social posts.',
          },
        ],
        tip: 'Remove extra blank lines or hidden formatting first whenever copying text from PDFs or websites.',
      };

    case 'developer-tools':
      return {
        steps: [
          {
            title: 'Paste Raw Input Data',
            detail: `Enter JSON, HTML, CSS, Base64, regex, or payload text into ${name}.`,
          },
          {
            title: 'Configure Validation / Format',
            detail: 'Choose indentation, encoding mode, or parsing rules tailored to your project.',
          },
          {
            title: 'Inspect Errors or Output',
            detail: 'Spot syntax warnings or formatted structure immediately inside the clean output pane.',
          },
          {
            title: 'Copy Production-Ready Output',
            detail: 'Copy verified output straight into your code editor or API client.',
          },
        ],
        tip: 'Everything executes privately on your machine — safe for inspecting internal configs and test payloads.',
      };

    default:
      return {
        steps: [
          {
            title: 'Provide Your Input',
            detail: `Add your text, details, or file into ${name}${maxSize} to get started immediately.`,
          },
          {
            title: 'Customize the Options',
            detail: 'Adjust sizes, formats, colors, or fields so the output matches exactly what you need.',
          },
          {
            title: 'Verify the Live Result',
            detail: 'Check the preview or generated output to make sure every detail is accurate.',
          },
          {
            title: 'Copy, Print or Download',
            detail: 'Export your finished result cleanly with no account or watermark required.',
          },
        ],
        tip: 'Bookmark this page so you can reopen the tool in one click on both mobile and laptop.',
      };
  }
}

export function ToolTutorialSection({ tool }: { tool: ToolDefinition }) {
  const { getToolConfig, isAdmin, siteSettings } = usePlatform();
  const slug = tool.canonicalSlug || tool.slug;
  const config = getToolConfig(slug);
  const [expanded, setExpanded] = useState(false);

  if (!siteSettings.showQuickGuideWhenNoVideo && !isAdmin) {
    return null;
  }

  const guide = buildDetailedGuide(tool);
  const guideTitle = config?.tutorialTitle?.trim() || `Complete Guide: How to Use ${tool.name}`;
  const customNote = config?.tutorialNote?.trim() || '';

  return (
    <section
      aria-label="Step-by-step guide"
      className="mb-6 rounded-2xl border border-emerald-400/55 dark:border-emerald-400/45 bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/60 dark:from-[#0c241e] dark:via-[#0d161b] dark:to-[#0a1d1b] p-4 sm:p-5 shadow-[0_0_24px_rgba(16,185,129,0.14)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="icon-cube-3d inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-md">
            <BookOpen className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 block">
              Detailed Quick Guide
            </span>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
              {guideTitle}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isAdmin && (
            <Link
              to={`/admin?edit=${encodeURIComponent(slug)}`}
              className="btn-3d-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-100"
            >
              <Pencil className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
              Edit Guide
            </Link>
          )}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="btn-3d-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold text-white cursor-pointer"
          >
            {expanded ? 'Hide Guide' : 'Read Full Guide'}
            {expanded ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Compact preview note when collapsed */}
      {!expanded && customNote && (
        <p className="mt-3 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed line-clamp-2">
          {customNote}
        </p>
      )}

      {expanded && (
        <div className="mt-4 space-y-4">
          {/* Custom Admin Instructions if provided */}
          {customNote && (
            <div className="rounded-xl border border-amber-400/45 bg-amber-50/80 dark:bg-amber-500/10 p-3.5 text-xs sm:text-sm text-slate-800 dark:text-amber-100 leading-relaxed">
              <div className="flex items-center gap-1.5 font-bold text-amber-700 dark:text-amber-300 mb-1">
                <Lightbulb className="w-4 h-4 shrink-0" aria-hidden="true" />
                Special Instructions
              </div>
              <p className="whitespace-pre-line">{customNote}</p>
            </div>
          )}

          {/* 4-Step Detailed Walkthrough */}
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {guide.steps.map((step, idx) => (
              <li
                key={step.title}
                className="rounded-xl border border-emerald-400/30 dark:border-emerald-400/20 bg-white/85 dark:bg-[#081316]/85 p-3.5 flex flex-col gap-1.5"
              >
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                    {idx + 1}
                  </span>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-tight">
                    {step.title}
                  </h3>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300/90 leading-relaxed">
                  {step.detail}
                </p>
              </li>
            ))}
          </ol>

          {/* Pro Tip & Privacy Strip */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200/80 dark:border-[#243342] bg-white/75 dark:bg-[#0a1219]/80 p-3 flex items-start gap-2.5 text-xs">
              <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                <strong className="text-slate-900 dark:text-white">Pro Tip:</strong> {guide.tip}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 dark:border-[#243342] bg-white/75 dark:bg-[#0a1219]/80 p-3 flex items-start gap-2.5 text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                <strong className="text-slate-900 dark:text-white inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                  Free &amp; Private:
                </strong>{' '}
                No account or watermark needed.{tool.acceptedTypes ? ` Accepted: ${tool.acceptedTypes.replace(/,/g, ', ')}.` : ''}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
