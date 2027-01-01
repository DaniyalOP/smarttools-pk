import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  Check,
  Code,
  Copy,
  Download,
  Eye,
  FileCode2,
  Heading2,
  Image as ImageIcon,
  Italic,
  Link2,
  Link2Off,
  List,
  ListOrdered,
  Quote,
  RotateCcw,
  Trash2,
} from 'lucide-react';

const SAMPLE_MARKDOWN = `# Welcome to SmartTools Markdown Editor

Write **Markdown** on the left and watch the *live HTML preview* update instantly on the right.

## Key Features

- **Real-time split view** with optional Sync Scroll
- **Formatting toolbar** for bold, italic, links, images, code, and lists
- **Safe client-side rendering** — zero server uploads, no signup required
- **Instant HTML export** ready to paste or download

### Formatting Examples

Inline \`const status = "ready";\` looks clean inside text. Combine ***bold & italic*** or ~~strikethrough~~ effortlessly.

> Everything runs privately inside your browser. Raw HTML tags like <script>alert("x")</script> are safely escaped as plain text.

### Code Block

\`\`\`javascript
function greet(name) {
  return \`Hello, \${name}! Welcome to Markdown.\`;
}

console.log(greet("Developer"));
\`\`\`

### Task List

- [x] Write clean Markdown
- [x] Preview live HTML output
- [ ] Export your finished HTML file

### Comparison Table

| Feature | Markdown | Output |
| :--- | :---: | ---: |
| Headings | \`# Title\` | \`<h1>Title</h1>\` |
| Links | \`[Docs](https://example.com)\` | Safe \`<a>\` |
| Lists | \`- Item\` | \`<ul><li>Item</li></ul>\` |

---

1. Use the toolbar buttons to insert syntax quickly.
2. Click **Sync Scroll** to lock both panes together.
3. Click **Export HTML** to download a styled HTML file.

Learn more at [CommonMark Reference](https://commonmark.org/help/).
`;

// Strict URL sanitizer: only allow http:, https:, mailto:, anchor #, or safe relative paths
function sanitizeUrl(raw: string, allowMailto = true): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('#') || trimmed.startsWith('/') || trimmed.startsWith('./') || trimmed.startsWith('../')) {
    return trimmed;
  }
  // Reject control characters or embedded whitespace before protocol
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return null;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('https://') || lower.startsWith('http://')) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return trimmed;
    } catch {
      return null;
    }
  }
  if (allowMailto && lower.startsWith('mailto:')) {
    return trimmed;
  }
  // Block javascript:, vbscript:, data:, file:, etc.
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    return null;
  }
  // Treat bare relative filenames safely
  return trimmed;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

type InlineToken =
  | { type: 'text'; value: string }
  | { type: 'code'; value: string }
  | { type: 'strong'; children: InlineToken[] }
  | { type: 'em'; children: InlineToken[] }
  | { type: 'strong-em'; children: InlineToken[] }
  | { type: 'del'; children: InlineToken[] }
  | { type: 'link'; href: string; label: InlineToken[]; external: boolean }
  | { type: 'image'; src: string; alt: string };

function tokenizeInline(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let i = 0;

  const pushText = (chunk: string) => {
    if (!chunk) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.type === 'text') {
      prev.value += chunk;
    } else {
      tokens.push({ type: 'text', value: chunk });
    }
  };

  while (i < text.length) {
    // Escaped punctuation
    if (text[i] === '\\' && i + 1 < text.length && /[\\`*_{}[\]()#+\-.!~|>]/.test(text[i + 1])) {
      pushText(text[i + 1]);
      i += 2;
      continue;
    }

    // Inline code `...`
    if (text[i] === '`') {
      const end = text.indexOf('`', i + 1);
      if (end !== -1) {
        tokens.push({ type: 'code', value: text.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    // Image ![alt](url)
    if (text[i] === '!' && text[i + 1] === '[') {
      const altEnd = text.indexOf(']', i + 2);
      if (altEnd !== -1 && text[altEnd + 1] === '(') {
        const urlEnd = text.indexOf(')', altEnd + 2);
        if (urlEnd !== -1) {
          const alt = text.slice(i + 2, altEnd);
          const rawUrl = text.slice(altEnd + 2, urlEnd).trim().split(/\s+/)[0] || '';
          const safeSrc = sanitizeUrl(rawUrl, false);
          if (safeSrc) {
            tokens.push({ type: 'image', src: safeSrc, alt });
          } else {
            pushText(`[Image blocked: ${alt || 'unsafe URL'}]`);
          }
          i = urlEnd + 1;
          continue;
        }
      }
    }

    // Link [label](url)
    if (text[i] === '[') {
      const labelEnd = text.indexOf(']', i + 1);
      if (labelEnd !== -1 && text[labelEnd + 1] === '(') {
        const urlEnd = text.indexOf(')', labelEnd + 2);
        if (urlEnd !== -1) {
          const rawLabel = text.slice(i + 1, labelEnd);
          const rawUrl = text.slice(labelEnd + 2, urlEnd).trim().split(/\s+/)[0] || '';
          const safeHref = sanitizeUrl(rawUrl, true);
          if (safeHref) {
            const external = /^https?:\/\//i.test(safeHref);
            tokens.push({
              type: 'link',
              href: safeHref,
              label: tokenizeInline(rawLabel),
              external,
            });
          } else {
            pushText(rawLabel);
          }
          i = urlEnd + 1;
          continue;
        }
      }
    }

    // Bold + Italic ***...*** or ___...___
    if (text.startsWith('***', i) || text.startsWith('___', i)) {
      const marker = text.slice(i, i + 3);
      const end = text.indexOf(marker, i + 3);
      if (end !== -1 && end > i + 3) {
        tokens.push({ type: 'strong-em', children: tokenizeInline(text.slice(i + 3, end)) });
        i = end + 3;
        continue;
      }
    }

    // Bold **...** or __...__
    if (text.startsWith('**', i) || text.startsWith('__', i)) {
      const marker = text.slice(i, i + 2);
      const end = text.indexOf(marker, i + 2);
      if (end !== -1 && end > i + 2) {
        tokens.push({ type: 'strong', children: tokenizeInline(text.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }

    // Strikethrough ~~...~~
    if (text.startsWith('~~', i)) {
      const end = text.indexOf('~~', i + 2);
      if (end !== -1 && end > i + 2) {
        tokens.push({ type: 'del', children: tokenizeInline(text.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }

    // Italic *...* or _..._
    if (text[i] === '*' || text[i] === '_') {
      const marker = text[i];
      const prevChar = i > 0 ? text[i - 1] : '';
      const nextChar = text[i + 1] || '';
      const validOpen = nextChar !== '' && !/\s/.test(nextChar) && !(marker === '_' && /\w/.test(prevChar));
      if (validOpen) {
        let end = text.indexOf(marker, i + 1);
        while (end !== -1 && marker === '_' && /\w/.test(text[end + 1] || '')) {
          end = text.indexOf(marker, end + 1);
        }
        if (end !== -1 && end > i + 1 && !/\s/.test(text[end - 1])) {
          tokens.push({ type: 'em', children: tokenizeInline(text.slice(i + 1, end)) });
          i = end + 1;
          continue;
        }
      }
    }

    pushText(text[i]);
    i += 1;
  }

  return tokens;
}

type TableAlign = 'left' | 'center' | 'right';

type ListItem = {
  tokens: InlineToken[];
  checked?: boolean;
};

type BlockNode =
  | { type: 'heading'; level: number; tokens: InlineToken[] }
  | { type: 'paragraph'; tokens: InlineToken[] }
  | { type: 'code'; lang: string; content: string }
  | { type: 'blockquote'; blocks: BlockNode[] }
  | { type: 'ul'; items: ListItem[] }
  | { type: 'ol'; items: ListItem[] }
  | { type: 'hr' }
  | { type: 'table'; headers: InlineToken[][]; aligns: TableAlign[]; rows: InlineToken[][][] };

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparator(line: string): TableAlign[] | null {
  const trimmed = line.trim();
  if (!trimmed.includes('|') && !trimmed.includes('-')) return null;
  const cells = splitTableRow(trimmed);
  if (cells.length === 0) return null;
  const aligns: TableAlign[] = [];
  for (const cell of cells) {
    if (!/^:?-{3,}:?$/.test(cell)) return null;
    if (cell.startsWith(':') && cell.endsWith(':')) aligns.push('center');
    else if (cell.endsWith(':')) aligns.push('right');
    else aligns.push('left');
  }
  return aligns;
}

function parseMarkdown(source: string): BlockNode[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const blocks: BlockNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Skip empty lines
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Fenced code block
    const fenceMatch = line.match(/^```([\w+-]*)\s*$/);
    if (fenceMatch) {
      const lang = fenceMatch[1] || '';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1; // skip closing fence
      blocks.push({ type: 'code', lang, content: codeLines.join('\n') });
      continue;
    }

    // Heading
    const headingMatch = line.match(/^(#{1,6})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      blocks.push({ type: 'heading', level, tokens: tokenizeInline(headingMatch[2].trim()) });
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // Blockquote
    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'blockquote', blocks: parseMarkdown(quoteLines.join('\n')) });
      continue;
    }

    // Table
    if (line.includes('|') && i + 1 < lines.length) {
      const aligns = isTableSeparator(lines[i + 1]);
      if (aligns) {
        const headers = splitTableRow(line).map((c) => tokenizeInline(c));
        const colCount = Math.max(headers.length, aligns.length);
        while (aligns.length < colCount) aligns.push('left');
        const rows: InlineToken[][][] = [];
        i += 2;
        while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
          const cells = splitTableRow(lines[i]).map((c) => tokenizeInline(c));
          while (cells.length < colCount) cells.push([{ type: 'text', value: '' }]);
          rows.push(cells.slice(0, colCount));
          i += 1;
        }
        blocks.push({ type: 'table', headers: headers.slice(0, colCount), aligns, rows });
        continue;
      }
    }

    // Unordered list (including task list)
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: ListItem[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        const raw = lines[i].replace(/^\s*[-*+]\s+/, '');
        const taskMatch = raw.match(/^\[([ xX])\]\s+(.*)$/);
        if (taskMatch) {
          items.push({
            checked: taskMatch[1].toLowerCase() === 'x',
            tokens: tokenizeInline(taskMatch[2]),
          });
        } else {
          items.push({ tokens: tokenizeInline(raw) });
        }
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: ListItem[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        const raw = lines[i].replace(/^\s*\d+\.\s+/, '');
        items.push({ tokens: tokenizeInline(raw) });
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Paragraph (consume consecutive non-special lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^```/.test(lines[i]) &&
      !/^(#{1,6})\s+/.test(lines[i]) &&
      !/^\s*([-*_])(\s*\1){2,}\s*$/.test(lines[i]) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !(lines[i].includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push({ type: 'paragraph', tokens: tokenizeInline(paraLines.join('\n')) });
  }

  return blocks;
}

function inlineTokensToHtml(tokens: InlineToken[]): string {
  return tokens
    .map((t) => {
      switch (t.type) {
        case 'text':
          return escapeHtml(t.value).replace(/\n/g, '<br />\n');
        case 'code':
          return `<code>${escapeHtml(t.value)}</code>`;
        case 'strong':
          return `<strong>${inlineTokensToHtml(t.children)}</strong>`;
        case 'em':
          return `<em>${inlineTokensToHtml(t.children)}</em>`;
        case 'strong-em':
          return `<strong><em>${inlineTokensToHtml(t.children)}</em></strong>`;
        case 'del':
          return `<del>${inlineTokensToHtml(t.children)}</del>`;
        case 'link': {
          const attrs = t.external ? ' target="_blank" rel="noopener noreferrer"' : '';
          return `<a href="${escapeHtml(t.href)}"${attrs}>${inlineTokensToHtml(t.label)}</a>`;
        }
        case 'image':
          return `<img src="${escapeHtml(t.src)}" alt="${escapeHtml(t.alt)}" loading="lazy" />`;
      }
    })
    .join('');
}

function blocksToHtml(blocks: BlockNode[], indent = ''): string {
  return blocks
    .map((b) => {
      switch (b.type) {
        case 'heading':
          return `${indent}<h${b.level}>${inlineTokensToHtml(b.tokens)}</h${b.level}>`;
        case 'paragraph':
          return `${indent}<p>${inlineTokensToHtml(b.tokens)}</p>`;
        case 'code': {
          const langAttr = b.lang ? ` class="language-${escapeHtml(b.lang)}"` : '';
          return `${indent}<pre><code${langAttr}>${escapeHtml(b.content)}</code></pre>`;
        }
        case 'blockquote':
          return `${indent}<blockquote>\n${blocksToHtml(b.blocks, `${indent}  `)}\n${indent}</blockquote>`;
        case 'ul': {
          const items = b.items
            .map((item) => {
              const prefix =
                item.checked !== undefined
                  ? `<input type="checkbox" disabled${item.checked ? ' checked' : ''} /> `
                  : '';
              return `${indent}  <li>${prefix}${inlineTokensToHtml(item.tokens)}</li>`;
            })
            .join('\n');
          return `${indent}<ul>\n${items}\n${indent}</ul>`;
        }
        case 'ol': {
          const items = b.items
            .map((item) => `${indent}  <li>${inlineTokensToHtml(item.tokens)}</li>`)
            .join('\n');
          return `${indent}<ol>\n${items}\n${indent}</ol>`;
        }
        case 'hr':
          return `${indent}<hr />`;
        case 'table': {
          const ths = b.headers
            .map(
              (h, idx) =>
                `${indent}      <th style="text-align: ${b.aligns[idx]}">${inlineTokensToHtml(h)}</th>`,
            )
            .join('\n');
          const trs = b.rows
            .map((row) => {
              const tds = row
                .map(
                  (cell, idx) =>
                    `${indent}      <td style="text-align: ${b.aligns[idx]}">${inlineTokensToHtml(cell)}</td>`,
                )
                .join('\n');
              return `${indent}    <tr>\n${tds}\n${indent}    </tr>`;
            })
            .join('\n');
          return `${indent}<table>\n${indent}  <thead>\n${indent}    <tr>\n${ths}\n${indent}    </tr>\n${indent}  </thead>\n${indent}  <tbody>\n${trs}\n${indent}  </tbody>\n${indent}</table>`;
        }
      }
    })
    .join('\n\n');
}

function buildExportDocument(bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Exported Markdown Document</title>
  <style>
    body {
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      max-width: 820px;
      margin: 40px auto;
      padding: 0 24px;
      line-height: 1.7;
      color: #0f172a;
      background: #ffffff;
    }
    h1, h2, h3, h4, h5, h6 { line-height: 1.3; margin-top: 1.5em; margin-bottom: 0.5em; font-weight: 700; }
    h1 { font-size: 2rem; border-bottom: 1px solid #e2e8f0; padding-bottom: 0.35em; }
    h2 { font-size: 1.5rem; border-bottom: 1px solid #f1f5f9; padding-bottom: 0.25em; }
    a { color: #059669; text-decoration: underline; }
    code { background: #f1f5f9; padding: 0.15em 0.4em; border-radius: 4px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.9em; }
    pre { background: #0f172a; color: #e2e8f0; padding: 16px; border-radius: 10px; overflow-x: auto; }
    pre code { background: transparent; padding: 0; color: inherit; }
    blockquote { border-left: 4px solid #10b981; margin: 1em 0; padding: 0.5em 1em; background: #f8fafc; color: #334155; }
    table { width: 100%; border-collapse: collapse; margin: 1.25em 0; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 12px; }
    th { background: #f1f5f9; font-weight: 700; }
    img { max-width: 100%; height: auto; border-radius: 8px; }
    hr { border: none; border-top: 1px solid #e2e8f0; margin: 2em 0; }
  </style>
</head>
<body>
${bodyHtml}
</body>
</html>
`;
}

function renderInlineReact(tokens: InlineToken[], keyPrefix: string): React.ReactNode[] {
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (token.type) {
      case 'text': {
        const lines = token.value.split('\n');
        return (
          <React.Fragment key={key}>
            {lines.map((part, lineIdx) => (
              <React.Fragment key={`${key}-l-${lineIdx}`}>
                {lineIdx > 0 && <br />}
                {part}
              </React.Fragment>
            ))}
          </React.Fragment>
        );
      }
      case 'code':
        return (
          <code
            key={key}
            className="rounded bg-slate-200/80 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[0.875em] text-emerald-700 dark:text-emerald-300"
          >
            {token.value}
          </code>
        );
      case 'strong':
        return (
          <strong key={key} className="font-bold text-slate-900 dark:text-white">
            {renderInlineReact(token.children, key)}
          </strong>
        );
      case 'em':
        return (
          <em key={key} className="italic">
            {renderInlineReact(token.children, key)}
          </em>
        );
      case 'strong-em':
        return (
          <strong key={key} className="font-bold italic text-slate-900 dark:text-white">
            {renderInlineReact(token.children, key)}
          </strong>
        );
      case 'del':
        return (
          <del key={key} className="line-through text-slate-500 dark:text-slate-400">
            {renderInlineReact(token.children, key)}
          </del>
        );
      case 'link':
        return (
          <a
            key={key}
            href={token.href}
            target={token.external ? '_blank' : undefined}
            rel={token.external ? 'noopener noreferrer' : undefined}
            className="font-medium text-emerald-600 dark:text-emerald-400 underline decoration-emerald-500/50 underline-offset-2 hover:text-emerald-700 dark:hover:text-emerald-300"
          >
            {renderInlineReact(token.label, key)}
          </a>
        );
      case 'image':
        return (
          <img
            key={key}
            src={token.src}
            alt={token.alt}
            loading="lazy"
            className="my-3 max-w-full rounded-lg border border-slate-200 dark:border-[#1B263B]"
          />
        );
    }
  });
}

function renderBlocksReact(blocks: BlockNode[], keyPrefix: string): React.ReactNode[] {
  return blocks.map((block, idx) => {
    const key = `${keyPrefix}-b-${idx}`;
    switch (block.type) {
      case 'heading': {
        const content = renderInlineReact(block.tokens, key);
        if (block.level === 1)
          return (
            <h1
              key={key}
              className="mb-3 mt-1 border-b border-slate-200 dark:border-[#1B263B] pb-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white"
            >
              {content}
            </h1>
          );
        if (block.level === 2)
          return (
            <h2
              key={key}
              className="mb-2.5 mt-6 border-b border-slate-100 dark:border-[#1B263B]/70 pb-1.5 text-xl font-bold text-slate-900 dark:text-white"
            >
              {content}
            </h2>
          );
        if (block.level === 3)
          return (
            <h3 key={key} className="mb-2 mt-5 text-lg font-bold text-slate-900 dark:text-white">
              {content}
            </h3>
          );
        return (
          <h4 key={key} className="mb-1.5 mt-4 text-base font-bold text-slate-800 dark:text-slate-100">
            {content}
          </h4>
        );
      }
      case 'paragraph':
        return (
          <p key={key} className="my-3 leading-7 text-slate-700 dark:text-slate-300">
            {renderInlineReact(block.tokens, key)}
          </p>
        );
      case 'code':
        return (
          <div key={key} className="my-4 overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
            {block.lang && (
              <div className="border-b border-slate-800 bg-slate-900 px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {block.lang}
              </div>
            )}
            <pre className="overflow-x-auto p-4 font-mono text-xs sm:text-[13px] leading-6 text-emerald-300">
              <code>{block.content}</code>
            </pre>
          </div>
        );
      case 'blockquote':
        return (
          <blockquote
            key={key}
            className="my-4 rounded-r-lg border-l-4 border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20 px-4 py-2 text-slate-700 dark:text-slate-300 italic"
          >
            {renderBlocksReact(block.blocks, key)}
          </blockquote>
        );
      case 'ul':
        return (
          <ul key={key} className="my-3 space-y-1.5 pl-5 text-slate-700 dark:text-slate-300 list-disc">
            {block.items.map((item, itemIdx) => (
              <li
                key={`${key}-li-${itemIdx}`}
                className={item.checked !== undefined ? 'list-none -ml-5 flex items-start gap-2' : 'leading-7'}
              >
                {item.checked !== undefined && (
                  <input
                    type="checkbox"
                    checked={item.checked}
                    readOnly
                    className="mt-1.5 h-4 w-4 accent-emerald-600 rounded"
                  />
                )}
                <span>{renderInlineReact(item.tokens, `${key}-li-${itemIdx}`)}</span>
              </li>
            ))}
          </ul>
        );
      case 'ol':
        return (
          <ol key={key} className="my-3 list-decimal space-y-1.5 pl-5 text-slate-700 dark:text-slate-300">
            {block.items.map((item, itemIdx) => (
              <li key={`${key}-li-${itemIdx}`} className="leading-7">
                {renderInlineReact(item.tokens, `${key}-li-${itemIdx}`)}
              </li>
            ))}
          </ol>
        );
      case 'hr':
        return <hr key={key} className="my-6 border-t border-slate-200 dark:border-[#1B263B]" />;
      case 'table':
        return (
          <div key={key} className="my-4 overflow-x-auto rounded-lg border border-slate-200 dark:border-[#1B263B]">
            <table className="w-full border-collapse text-sm">
              <thead className="bg-slate-100 dark:bg-[#0A101D]">
                <tr>
                  {block.headers.map((header, hIdx) => {
                    const alignClass =
                      block.aligns[hIdx] === 'center'
                        ? 'text-center'
                        : block.aligns[hIdx] === 'right'
                          ? 'text-right'
                          : 'text-left';
                    return (
                      <th
                        key={`${key}-th-${hIdx}`}
                        className={`border-b border-slate-200 dark:border-[#1B263B] px-3.5 py-2.5 font-bold text-slate-900 dark:text-white ${alignClass}`}
                      >
                        {renderInlineReact(header, `${key}-th-${hIdx}`)}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#1B263B]">
                {block.rows.map((row, rIdx) => (
                  <tr key={`${key}-tr-${rIdx}`} className="hover:bg-slate-50 dark:hover:bg-[#0A101D]/50">
                    {row.map((cell, cIdx) => {
                      const alignClass =
                        block.aligns[cIdx] === 'center'
                          ? 'text-center'
                          : block.aligns[cIdx] === 'right'
                            ? 'text-right'
                            : 'text-left';
                      return (
                        <td
                          key={`${key}-td-${rIdx}-${cIdx}`}
                          className={`px-3.5 py-2 text-slate-700 dark:text-slate-300 ${alignClass}`}
                        >
                          {renderInlineReact(cell, `${key}-td-${rIdx}-${cIdx}`)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
    }
  });
}

export default function MarkdownHtmlEditor() {
  const [markdown, setMarkdown] = useState<string>(SAMPLE_MARKDOWN);
  const [rightView, setRightView] = useState<'preview' | 'html'>('preview');
  const [syncScroll, setSyncScroll] = useState<boolean>(true);
  const [copiedHtml, setCopiedHtml] = useState<boolean>(false);
  const [mobileTab, setMobileTab] = useState<'input' | 'preview'>('input');
  const [toast, setToast] = useState<string | null>(null);

  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const activeScroller = useRef<'editor' | 'preview' | null>(null);
  const scrollResetTimer = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2000);
  };

  // Sync SEO metadata when mounted standalone
  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Free Markdown to HTML Live Editor';

    let metaDesc = document.querySelector('meta[name="description"]');
    const prevDesc = metaDesc?.getAttribute('content') ?? null;
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.setAttribute('name', 'description');
      document.head.appendChild(metaDesc);
    }
    metaDesc.setAttribute(
      'content',
      'Write Markdown and see live HTML preview. Export clean HTML code instantly. No signup required.',
    );

    return () => {
      document.title = prevTitle;
      if (metaDesc && prevDesc !== null) {
        metaDesc.setAttribute('content', prevDesc);
      }
      if (scrollResetTimer.current !== null) {
        window.clearTimeout(scrollResetTimer.current);
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const parsedBlocks = useMemo(() => parseMarkdown(markdown), [markdown]);
  const generatedHtml = useMemo(() => blocksToHtml(parsedBlocks), [parsedBlocks]);

  const stats = useMemo(() => {
    const trimmed = markdown.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const lines = markdown.length ? markdown.split(/\r\n?|\n/).length : 0;
    return { words, chars: markdown.length, lines };
  }, [markdown]);

  // Synchronized proportional scroll between Markdown textarea and Preview/HTML pane
  const handleSyncScroll = (source: 'editor' | 'preview') => {
    if (!syncScroll) return;
    if (activeScroller.current && activeScroller.current !== source) return;

    const fromEl = source === 'editor' ? editorRef.current : previewRef.current;
    const toEl = source === 'editor' ? previewRef.current : editorRef.current;
    if (!fromEl || !toEl) return;

    const fromMax = fromEl.scrollHeight - fromEl.clientHeight;
    const toMax = toEl.scrollHeight - toEl.clientHeight;
    if (fromMax <= 0 || toMax <= 0) return;

    activeScroller.current = source;
    const ratio = fromEl.scrollTop / fromMax;
    toEl.scrollTop = ratio * toMax;

    if (scrollResetTimer.current !== null) {
      window.clearTimeout(scrollResetTimer.current);
    }
    scrollResetTimer.current = window.setTimeout(() => {
      activeScroller.current = null;
    }, 60);
  };

  // Toolbar helper: wraps selection or inserts placeholder cleanly while preserving scroll
  const applySyntax = (
    prefix: string,
    suffix: string,
    placeholder: string,
    blockStart = false,
  ) => {
    const el = editorRef.current;
    if (!el) return;

    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = markdown.slice(start, end) || placeholder;

    let before = markdown.slice(0, start);
    const after = markdown.slice(end);
    if (blockStart && before.length > 0 && !before.endsWith('\n')) {
      before += '\n';
    }

    const insertion = `${prefix}${selected}${suffix}`;
    const nextValue = `${before}${insertion}${after}`;
    setMarkdown(nextValue);

    requestAnimationFrame(() => {
      el.focus();
      const selStart = before.length + prefix.length;
      const selEnd = selStart + selected.length;
      el.setSelectionRange(selStart, selEnd);
    });
  };

  const applyLinePrefix = (linePrefix: string, placeholder: string) => {
    const el = editorRef.current;
    if (!el) return;

    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = markdown.slice(start, end);

    if (selected.includes('\n')) {
      const transformed = selected
        .split('\n')
        .map((line, idx) =>
          linePrefix === '1. ' ? `${idx + 1}. ${line}` : `${linePrefix}${line}`,
        )
        .join('\n');
      const next = markdown.slice(0, start) + transformed + markdown.slice(end);
      setMarkdown(next);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start, start + transformed.length);
      });
    } else {
      applySyntax(linePrefix, '', placeholder, true);
    }
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = `${markdown.slice(0, start)}  ${markdown.slice(end)}`;
      setMarkdown(next);
      requestAnimationFrame(() => {
        el.setSelectionRange(start + 2, start + 2);
      });
      return;
    }
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey) {
      const key = e.key.toLowerCase();
      if (key === 'b') {
        e.preventDefault();
        applySyntax('**', '**', 'bold text');
      } else if (key === 'i') {
        e.preventDefault();
        applySyntax('*', '*', 'italic text');
      } else if (key === 'k') {
        e.preventDefault();
        applySyntax('[', '](https://example.com)', 'link text');
      }
    }
  };

  const handleCopyHtml = async () => {
    try {
      await navigator.clipboard.writeText(generatedHtml);
    } catch {
      const temp = document.createElement('textarea');
      temp.value = generatedHtml;
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
    }
    setCopiedHtml(true);
    showToast('✅ Copied!');
    window.setTimeout(() => setCopiedHtml(false), 1800);
  };

  const handleExportHtml = () => {
    const fullDoc = buildExportDocument(generatedHtml);
    const blob = new Blob([fullDoc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'markdown-export.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('💾 Downloaded!');
  };

  const toolbarBtnClass =
    'inline-flex items-center gap-1.5 rounded-lg border border-transparent px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-slate-200 dark:hover:border-[#1B263B] hover:bg-white dark:hover:bg-[#0D1424] transition-colors cursor-pointer';

  return (
    <div className="[--primary-color:#059669] dark:[--primary-color:#10b981] [--bg-dark:#F4F6F9] dark:[--bg-dark:#090C10] [--text-main:#0F172A] dark:[--text-main:#F3F6F9] [--border-radius:0.75rem] min-h-screen bg-[var(--bg-dark)] text-[var(--text-main)]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-5">
        {/* Header */}
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--primary-color)]">
              Developer Tools · Client-Side Only
            </p>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[var(--text-main)]">
              Free Markdown to HTML Live Editor
            </h1>
            <p className="max-w-2xl text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Write Markdown and see live HTML preview with synchronized scrolling. Export clean, safe HTML code instantly with no signup required.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyHtml}
              className="inline-flex items-center gap-1.5 rounded-[var(--border-radius)] border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] hover:border-emerald-500/60 px-4 py-2 text-xs font-semibold text-[var(--text-main)] transition-colors cursor-pointer"
            >
              {copiedHtml ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedHtml ? 'Copied HTML' : 'Copy HTML'}
            </button>
            <button
              type="button"
              onClick={handleExportHtml}
              className="inline-flex items-center gap-1.5 rounded-[var(--border-radius)] bg-[var(--primary-color)] hover:opacity-90 px-4 py-2 text-xs font-semibold text-white transition-opacity cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export HTML
            </button>
          </div>
        </header>

        {/* Main Editor Card */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] shadow-sm">
          {/* Formatting Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-[#1B263B] bg-slate-50/90 dark:bg-[#0A101D] px-3 py-2">
            <div className="flex flex-wrap items-center gap-0.5" role="toolbar" aria-label="Markdown formatting toolbar">
              <button
                type="button"
                onClick={() => applyLinePrefix('## ', 'Heading')}
                className={toolbarBtnClass}
                title="Heading"
              >
                <Heading2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Heading</span>
              </button>
              <button
                type="button"
                onClick={() => applySyntax('**', '**', 'bold text')}
                className={toolbarBtnClass}
                title="Bold (Ctrl+B)"
              >
                <Bold className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Bold</span>
              </button>
              <button
                type="button"
                onClick={() => applySyntax('*', '*', 'italic text')}
                className={toolbarBtnClass}
                title="Italic (Ctrl+I)"
              >
                <Italic className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Italic</span>
              </button>
              <span className="mx-1 h-4 w-px bg-slate-200 dark:bg-[#1B263B]" aria-hidden="true" />
              <button
                type="button"
                onClick={() => applySyntax('[', '](https://example.com)', 'link text')}
                className={toolbarBtnClass}
                title="Link (Ctrl+K)"
              >
                <Link2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Link</span>
              </button>
              <button
                type="button"
                onClick={() => applySyntax('![', '](https://example.com/image.png)', 'alt text')}
                className={toolbarBtnClass}
                title="Image"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Image</span>
              </button>
              <button
                type="button"
                onClick={() => applySyntax('`', '`', 'code')}
                className={toolbarBtnClass}
                title="Inline Code"
              >
                <Code className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Code</span>
              </button>
              <button
                type="button"
                onClick={() => applySyntax('```javascript\n', '\n```', '// code here', true)}
                className={toolbarBtnClass}
                title="Code Block"
              >
                <FileCode2 className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Block</span>
              </button>
              <span className="mx-1 h-4 w-px bg-slate-200 dark:bg-[#1B263B]" aria-hidden="true" />
              <button
                type="button"
                onClick={() => applyLinePrefix('- ', 'List item')}
                className={toolbarBtnClass}
                title="Bullet List"
              >
                <List className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">List</span>
              </button>
              <button
                type="button"
                onClick={() => applyLinePrefix('1. ', 'List item')}
                className={toolbarBtnClass}
                title="Numbered List"
              >
                <ListOrdered className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Ordered</span>
              </button>
              <button
                type="button"
                onClick={() => applyLinePrefix('> ', 'Quote')}
                className={toolbarBtnClass}
                title="Blockquote"
              >
                <Quote className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Quote</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setSyncScroll((prev) => {
                    const next = !prev;
                    showToast(next ? '🔗 Sync Scroll On' : 'Sync Scroll Off');
                    return next;
                  })
                }
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  syncScroll
                    ? 'border-emerald-500/40 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-[#1B263B] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                aria-pressed={syncScroll}
              >
                {syncScroll ? <Link2 className="h-3.5 w-3.5" /> : <Link2Off className="h-3.5 w-3.5" />}
                Sync Scroll
              </button>
              <button
                type="button"
                onClick={() => {
                  setMarkdown(SAMPLE_MARKDOWN);
                  showToast('✨ Sample restored!');
                }}
                className={toolbarBtnClass}
                title="Restore sample"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sample</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMarkdown('');
                  setMobileTab('input');
                  showToast('🗑️ Cleared!');
                }}
                className={toolbarBtnClass}
                title="Clear editor"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Clear</span>
              </button>
            </div>
          </div>

          {/* Mobile Tab Switcher (<768px) */}
          <div
            className="grid grid-cols-2 gap-1 border-b border-slate-200 dark:border-[#1B263B] bg-slate-50/60 dark:bg-[#0A101D] p-1.5 md:hidden"
            role="tablist"
            aria-label="Markdown Editor View"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === 'input'}
              onClick={() => setMobileTab('input')}
              className={`rounded-lg py-2 text-xs font-bold transition-colors cursor-pointer ${
                mobileTab === 'input'
                  ? 'bg-[var(--primary-color)] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Markdown Input
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === 'preview'}
              onClick={() => setMobileTab('preview')}
              className={`rounded-lg py-2 text-xs font-bold transition-colors cursor-pointer ${
                mobileTab === 'preview'
                  ? 'bg-[var(--primary-color)] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {rightView === 'preview' ? 'Live Preview' : 'HTML Output'}
            </button>
          </div>

          {/* Split View (Desktop >=768px) / Tabbed View (Mobile <768px) */}
          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-[#1B263B]">
            {/* Left Pane: Markdown Input */}
            <div className={`${mobileTab === 'input' ? 'flex' : 'hidden'} md:flex flex-col min-w-0`}>
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#1B263B]/70 bg-white dark:bg-[#0D1424] px-4 py-2">
                <label
                  htmlFor="md-editor-input"
                  className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                >
                  Markdown Input
                </label>
                <span className="text-[11px] font-medium tabular-nums text-slate-400 dark:text-slate-500">
                  {stats.lines} lines · {stats.words} words · {stats.chars} chars
                </span>
              </div>
              <textarea
                id="md-editor-input"
                ref={editorRef}
                value={markdown}
                onChange={(e) => setMarkdown(e.target.value)}
                onScroll={() => handleSyncScroll('editor')}
                onKeyDown={handleEditorKeyDown}
                spellCheck={false}
                placeholder="Start writing Markdown here..."
                className="h-[460px] md:h-[580px] w-full resize-none bg-white dark:bg-[#0D1424] p-4 sm:p-5 font-mono text-sm leading-6 text-[var(--text-main)] placeholder:text-slate-400 focus:outline-none"
              />
            </div>

            {/* Right Pane: HTML Live Preview / Raw HTML Source */}
            <div className={`${mobileTab === 'preview' ? 'flex' : 'hidden'} md:flex flex-col min-w-0`}>
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#1B263B]/70 bg-white dark:bg-[#0D1424] px-4 py-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {rightView === 'preview' ? 'HTML Live Preview' : 'Generated HTML'}
                </span>
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] p-0.5">
                  <button
                    type="button"
                    onClick={() => setRightView('preview')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      rightView === 'preview'
                        ? 'bg-white dark:bg-[#0D1424] text-[var(--primary-color)] shadow-sm'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <Eye className="h-3 w-3" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setRightView('html')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      rightView === 'html'
                        ? 'bg-white dark:bg-[#0D1424] text-[var(--primary-color)] shadow-sm'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <FileCode2 className="h-3 w-3" />
                    HTML
                  </button>
                </div>
              </div>

              <div
                ref={previewRef}
                onScroll={() => handleSyncScroll('preview')}
                className={`h-[460px] md:h-[580px] overflow-y-auto ${
                  rightView === 'html'
                    ? 'bg-slate-950 p-4 sm:p-5'
                    : 'bg-slate-50/40 dark:bg-[#090C10]/60 p-5 sm:p-6'
                }`}
              >
                {rightView === 'preview' ? (
                  markdown.trim() ? (
                    <article className="max-w-none break-words text-sm sm:text-[15px]">
                      {renderBlocksReact(parsedBlocks, 'md')}
                    </article>
                  ) : (
                    <p className="text-sm text-slate-400 dark:text-slate-500 italic">
                      Your live HTML preview will appear here as you type Markdown...
                    </p>
                  )
                ) : (
                  <pre className="whitespace-pre-wrap break-words font-mono text-xs sm:text-[13px] leading-6 text-emerald-300">
                    <code>{generatedHtml || '<!-- HTML output appears here -->'}</code>
                  </pre>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Bottom Info Strip */}
        <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 px-1">
          <span>Shortcuts: Ctrl/Cmd + B (Bold), Ctrl/Cmd + I (Italic), Ctrl/Cmd + K (Link), Tab (Indent)</span>
          <span>100% browser-based · Raw HTML is safely escaped</span>
        </footer>
      </div>

      {/* Bottom Toast Notification (2s auto-dismiss) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-[var(--border-radius)] border border-emerald-500/40 bg-slate-900 dark:bg-[#11161D] px-4 py-2.5 text-sm font-semibold text-white shadow-xl pointer-events-none whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
