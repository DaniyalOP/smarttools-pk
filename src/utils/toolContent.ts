import { getCategoryBySlug } from '../data/categories';
import { getPrimaryUniqueTools, getToolsByCategory } from '../data/tools';
import type { ToolDefinition, ToolFaq } from '../types/tool';

export interface ToolSeoContent {
  whatIsHeading: string;
  whatIsParagraph: string;
  howToHeading: string;
  steps: string[];
  faqs: ToolFaq[];
  wordCount: number;
}

const SUITE_LABEL: Record<string, string> = {
  image: 'browser-based image editor and converter',
  pdf: 'client-side PDF utility',
  text: 'online text formatting and analysis tool',
  developer: 'developer utility',
  calculator: 'online calculator',
  unit: 'instant unit converter',
  color: 'color design utility',
  generator: 'online generator',
  seo: 'search engine optimization utility',
  audio: 'browser-based audio tool',
  video: 'client-side video utility',
  file: 'local file utility',
  data: 'on-device data cleaning tool',
  ai: 'AI-assisted photo editing tool',
  pro: 'everyday productivity tool',
};

const SUITE_STEPS: Record<string, (name: string) => string[]> = {
  image: (name) => [
    `Upload your JPG, PNG, or WebP photo into ${name} using the picker or drag-and-drop area.`,
    'Adjust the output settings, dimensions, quality, or visual options while checking the live preview.',
    'Click the action button and download your updated image directly to your device with zero server uploads.',
  ],
  pdf: (name) => [
    `Select one or more PDF files from your device to load them safely into ${name}.`,
    'Choose the page range, rotation, order, or optimization options that match the result you want.',
    'Process the file locally in your browser and save the finished PDF immediately.',
  ],
  text: (name) => [
    `Paste or type your content into the input box inside ${name}.`,
    'Pick any formatting, cleanup, or comparison option you need to transform the text automatically.',
    'Review the updated output right away and copy it to your clipboard or download it in one click.',
  ],
  developer: (name) => [
    `Paste your source code, JSON, markup, or token directly into the ${name} editor.`,
    'Run the formatting, validation, encoding, or inspection mode and review any highlighted issues.',
    'Copy the clean, ready-to-use output back into your project without sending code to third-party servers.',
  ],
  calculator: (name) => [
    `Enter your numbers, rates, or dates into the clear input fields inside ${name}.`,
    'Check the automatic formula breakdown, totals, and helpful summary figures updated in real time.',
    'Adjust any value to compare scenarios or copy the final result for your records.',
  ],
  unit: (name) => [
    `Type the starting measurement into the input value box of ${name}.`,
    'Confirm the source and target units — or swap them in a single tap if you need the reverse conversion.',
    'Read the exact converted figure instantly and copy it for homework, work, or daily planning.',
  ],
  color: (name) => [
    `Pick a color visually or paste an existing HEX, RGB, or HSL value into ${name}.`,
    'Fine-tune the shades, stops, or contrast pairing until the palette meets your design goal.',
    'Copy the ready-to-paste CSS code or color values directly into your stylesheet or design tool.',
  ],
  generator: (name) => [
    `Fill in your text, details, or preferences inside ${name}.`,
    'Customize the layout, length, format, or styling options while watching the live preview update.',
    'Download or copy the finished output for instant sharing, printing, or daily use.',
  ],
  seo: (name) => [
    `Enter your page URL, title, description, or draft content into ${name}.`,
    'Review the generated tags, character counts, density metrics, or social card preview carefully.',
    'Copy the clean snippet into your website head section or save the file for your site.',
  ],
  audio: (name) => [
    `Add your audio clip or enter the text you want to convert inside ${name}.`,
    'Choose your preferred voice, language, trim range, or loudness level and preview the output.',
    'Download the resulting audio file or play it back directly inside your browser.',
  ],
  video: (name) => [
    `Select a short video or animation file from your device inside ${name}.`,
    'Set your start and end timestamps, frame options, or compression preferences using the preview.',
    'Export the finished thumbnail, clip, or GIF directly from your browser without cloud queues.',
  ],
  file: (name) => [
    `Drop or select your file from your phone or computer inside ${name}.`,
    'Inspect the detected details, hash checksum, archive contents, or converted data structure.',
    'Copy the verified values or download the converted file right back to your device.',
  ],
  data: (name) => [
    `Upload a CSV, TSV, or JSON file (up to 10 MB) or paste raw rows into ${name}.`,
    'Review detected duplicates, blanks, spacing issues, date formats, and emails, then apply one-click fixes.',
    'Inspect the live cleaned table and export your spotless CSV or JSON file directly from your device.',
  ],
  ai: (name) => [
    `Upload a clear PNG, JPG, or WebP photo into ${name} and brush over the area you want to fix.`,
    'Choose the best removal mode and adjust edge blending or brightness until the preview looks natural.',
    'Compare Before and After using the slider, then download your EXIF-free edited image immediately.',
  ],
  pro: (name) => [
    `Enter your information or upload your source file into ${name}.`,
    'Customize the template, fields, or styling options while checking the clean live preview.',
    'Export or download the final print-ready result straight to your device in seconds.',
  ],
};

function cleanSentence(text: string): string {
  const s = text.replace(/\s+/g, ' ').trim();
  if (!s) return '';
  return /[.!?]$/.test(s) ? s : `${s}.`;
}

/**
 * Generates natural, human-readable SEO content (~200 words) for every tool page:
 * - "What is [tool]?" paragraph
 * - 3 numbered "How to use" steps
 * - 3 unique, helpful FAQs (reusing the tool's own FAQs first)
 */
export function buildToolSeoContent(tool: ToolDefinition): ToolSeoContent {
  const category = getCategoryBySlug(tool.category);
  const categoryLabel = category ? category.name.replace(/[^\w\s&/+.-]/g, '').trim() : 'Online Tools';
  const kind = SUITE_LABEL[tool.suite] || 'browser-based online tool';
  const isAi = tool.suite === 'ai';

  const baseDesc = cleanSentence(tool.description || tool.shortDescription);
  const privacyLine = isAi
    ? `Files are processed in memory with EXIF metadata stripped and automatically deleted after 60 seconds, keeping your photos protected.`
    : `Everything runs directly inside your browser so your files and text stay private on your device with no hidden uploads, no account signup, and no software to install.`;
  const usageLine = `Whether you are working on a phone, tablet, or desktop computer, ${tool.name} sits neatly inside our ${categoryLabel} suite so you can get fast, accurate results anytime and switch smoothly to related utilities whenever you need another step completed.`;

  const whatIsParagraph = `${tool.name} is a free ${kind} built to help you finish everyday tasks quickly without complicated menus. ${baseDesc} ${privacyLine} ${usageLine}`;

  const stepsFactory = SUITE_STEPS[tool.suite] || SUITE_STEPS.pro;
  const steps = stepsFactory(tool.name);

  // Start with the tool's curated FAQs, then fill up to 3 naturally without duplicates
  const faqs: ToolFaq[] = [];
  const seenQ = new Set<string>();
  const addFaq = (q: string, a: string) => {
    const key = q.trim().toLowerCase();
    if (!q.trim() || !a.trim() || seenQ.has(key)) return;
    seenQ.add(key);
    faqs.push({ question: q.trim(), answer: cleanSentence(a) });
  };

  for (const faq of tool.faqs || []) {
    if (faqs.length >= 3) break;
    addFaq(faq.question, faq.answer);
  }

  const fallbackFaqs: ToolFaq[] = [
    {
      question: `Is ${tool.name} free to use online?`,
      answer: `Yes. ${tool.name} is completely free on SmartTools PK with no registration, watermark, or subscription required. Open the page in any modern browser and start using it right away.`,
    },
    {
      question: isAi
        ? `Are my photos stored after using ${tool.name}?`
        : `Are my files uploaded to a server when I use ${tool.name}?`,
      answer: isAi
        ? `No. Images sent for AI analysis are held only in memory, stripped of EXIF metadata, and automatically wiped within 60 seconds. Nothing is saved to disk.`
        : `No. ${tool.name} processes your input locally inside your browser, so your documents, images, and text stay private on your own device.`,
    },
    {
      question: `Does ${tool.name} work on mobile phones and desktops?`,
      answer: `Yes. The tool is designed to adapt cleanly to Android, iPhone, iPad, Mac, and Windows browsers so you can complete tasks comfortably on any screen size.`,
    },
  ];

  for (const fb of fallbackFaqs) {
    if (faqs.length >= 3) break;
    addFaq(fb.question, fb.answer);
  }

  const allText = [whatIsParagraph, ...steps, ...faqs.map((f) => `${f.question} ${f.answer}`)].join(' ');
  const wordCount = allText.trim().split(/\s+/).filter(Boolean).length;

  return {
    whatIsHeading: `What is ${tool.name}?`,
    whatIsParagraph,
    howToHeading: `How to use ${tool.name}`,
    steps,
    faqs,
    wordCount,
  };
}

/**
 * Picks 4 related tools from the same category (excluding self and alias duplicates).
 * If a category has fewer than 4 sibling tools (e.g. Data or AI Studio), fills the
 * remaining slots with popular complementary tools so every page always shows 4 links.
 */
export function getRelatedToolsForTool(tool: ToolDefinition, count = 4): ToolDefinition[] {
  const selfCanonical = tool.canonicalSlug || tool.slug;
  const sameCategory = getToolsByCategory(tool.category).filter(
    (t) => !t.canonicalSlug && t.slug !== selfCanonical && t.slug !== tool.slug,
  );

  const picked: ToolDefinition[] = sameCategory.slice(0, count);
  if (picked.length < count) {
    const usedSlugs = new Set([selfCanonical, tool.slug, ...picked.map((t) => t.slug)]);
    const fallbackPool = getPrimaryUniqueTools().filter(
      (t) => !usedSlugs.has(t.slug) && t.popular,
    );
    const extraPool = getPrimaryUniqueTools().filter((t) => !usedSlugs.has(t.slug));
    for (const candidate of [...fallbackPool, ...extraPool]) {
      if (picked.length >= count) break;
      if (usedSlugs.has(candidate.slug)) continue;
      usedSlugs.add(candidate.slug);
      picked.push(candidate);
    }
  }

  return picked;
}
