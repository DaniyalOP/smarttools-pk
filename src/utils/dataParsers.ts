// Safe, eval-free parsers and formatters for JSON, XML, HTML, CSS, JS, and CSV.

export function formatXml(xml: string, indent = '  '): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, 'application/xml');
  const parseErr = doc.querySelector('parsererror');
  if (parseErr) {
    throw new Error(parseErr.textContent?.split('\n')[0] || 'Invalid XML syntax.');
  }
  const normalized = xml.replace(/>\s*</g, '><').trim();
  const tokens = normalized.replace(/(>)(<)(\/*)/g, '$1\n$2$3').split('\n');
  let depth = 0;
  const lines: string[] = [];
  for (const token of tokens) {
    const trimmed = token.trim();
    if (!trimmed) continue;
    if (/^<\/\w/.test(trimmed)) {
      depth = Math.max(0, depth - 1);
    }
    lines.push(indent.repeat(depth) + trimmed);
    if (
      /^<\w[^>]*[^/]>.*$/.test(trimmed) &&
      !/^<(\w+)[^>]*>.*<\/\1>$/.test(trimmed) &&
      !trimmed.startsWith('<?') &&
      !trimmed.startsWith('<!')
    ) {
      depth++;
    }
  }
  return lines.join('\n');
}

export function formatHtml(html: string, indent = '  '): string {
  const voidTags = new Set([
    'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link',
    'meta', 'param', 'source', 'track', 'wbr',
  ]);
  const tokens = html
    .replace(/>\s+</g, '><')
    .replace(/(>)(<)/g, '$1\n$2')
    .split('\n');

  let depth = 0;
  const out: string[] = [];
  for (const raw of tokens) {
    const line = raw.trim();
    if (!line) continue;
    if (/^<\//.test(line)) {
      depth = Math.max(0, depth - 1);
    }
    out.push(indent.repeat(depth) + line);

    const openMatch = line.match(/^<([a-zA-Z0-9-]+)(?:\s|>)/);
    if (openMatch) {
      const tag = openMatch[1].toLowerCase();
      const selfClosing =
        voidTags.has(tag) ||
        line.endsWith('/>') ||
        line.startsWith('<!') ||
        line.startsWith('<?') ||
        new RegExp(`</${tag}>\\s*$`, 'i').test(line);
      if (!selfClosing) depth++;
    }
  }
  return out.join('\n');
}

export function minifyCss(css: string): string {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,>+~])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();
}

export function minifyJsConservative(code: string): string {
  // String-aware comment and redundant whitespace stripper (no eval, no AST mangling)
  let out = '';
  let i = 0;
  const len = code.length;
  let lastNonSpace = '';

  while (i < len) {
    const ch = code[i];
    const next = code[i + 1];

    // String literals
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch;
      out += ch;
      i++;
      while (i < len) {
        out += code[i];
        if (code[i] === '\\' && i + 1 < len) {
          out += code[i + 1];
          i += 2;
          continue;
        }
        if (code[i] === quote) {
          i++;
          break;
        }
        i++;
      }
      lastNonSpace = quote;
      continue;
    }

    // Single-line comment
    if (ch === '/' && next === '/') {
      i += 2;
      while (i < len && code[i] !== '\n') i++;
      continue;
    }

    // Multi-line comment
    if (ch === '/' && next === '*') {
      i += 2;
      while (i + 1 < len && !(code[i] === '*' && code[i + 1] === '/')) i++;
      i += 2;
      continue;
    }

    // Whitespace
    if (/\s/.test(ch)) {
      let sawNewline = ch === '\n';
      i++;
      while (i < len && /\s/.test(code[i])) {
        if (code[i] === '\n') sawNewline = true;
        i++;
      }
      const upcoming = code[i] ?? '';
      const needSpace =
        /[a-zA-Z0-9_$]/.test(lastNonSpace) && /[a-zA-Z0-9_$]/.test(upcoming);
      if (needSpace) out += ' ';
      else if (sawNewline && !'{};,(=[&|?:'.includes(lastNonSpace) && !'}])'.includes(upcoming)) {
        out += '\n';
      }
      continue;
    }

    out += ch;
    lastNonSpace = ch;
    i++;
  }

  return out.trim();
}

export function parseCsvToJson(
  csvText: string,
  options: { delimiter: string; hasHeader: boolean }
): Record<string, string>[] | string[][] {
  const delimiter = options.delimiter === '\\t' ? '\t' : options.delimiter || ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(field);
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const nonEmptyRows = rows.filter((r) => !(r.length === 1 && r[0].trim() === ''));
  if (nonEmptyRows.length === 0) return [];
  if (!options.hasHeader) return nonEmptyRows;

  const headers = nonEmptyRows[0].map((h, idx) => h.trim() || `column_${idx + 1}`);
  return nonEmptyRows.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = r[idx] ?? '';
    });
    return obj;
  });
}

function flattenObject(obj: Record<string, unknown>, prefix = ''): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, val] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
      Object.assign(result, flattenObject(val as Record<string, unknown>, fullKey));
    } else if (Array.isArray(val)) {
      result[fullKey] = JSON.stringify(val);
    } else {
      result[fullKey] = val === null || val === undefined ? '' : String(val);
    }
  }
  return result;
}

function csvEscape(val: string, delimiter: string): string {
  if (val.includes('"') || val.includes('\n') || val.includes('\r') || val.includes(delimiter)) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export function convertJsonToCsv(jsonInput: string, delimiter = ','): { csv: string; headers: string[]; rows: string[][] } {
  const parsed = JSON.parse(jsonInput);
  const arr = Array.isArray(parsed) ? parsed : [parsed];
  if (arr.length === 0) return { csv: '', headers: [], rows: [] };

  const flatRows = arr.map((item) =>
    item !== null && typeof item === 'object' && !Array.isArray(item)
      ? flattenObject(item as Record<string, unknown>)
      : { value: String(item) }
  );

  const headerSet = new Set<string>();
  flatRows.forEach((r) => Object.keys(r).forEach((k) => headerSet.add(k)));
  const headers = Array.from(headerSet);

  const rows = flatRows.map((r) => headers.map((h) => r[h] ?? ''));
  const lines = [
    headers.map((h) => csvEscape(h, delimiter)).join(delimiter),
    ...rows.map((r) => r.map((v) => csvEscape(v, delimiter)).join(delimiter)),
  ];
  return { csv: lines.join('\n'), headers, rows };
}

function xmlNodeToObject(node: Element): unknown {
  const obj: Record<string, unknown> = {};

  if (node.attributes.length > 0) {
    const attrs: Record<string, string> = {};
    for (let i = 0; i < node.attributes.length; i++) {
      const a = node.attributes[i];
      attrs[`@${a.name}`] = a.value;
    }
    Object.assign(obj, attrs);
  }

  const elementChildren = Array.from(node.children);
  if (elementChildren.length === 0) {
    const text = (node.textContent || '').trim();
    if (Object.keys(obj).length === 0) return text;
    if (text) obj['#text'] = text;
    return obj;
  }

  for (const child of elementChildren) {
    const val = xmlNodeToObject(child);
    if (child.tagName in obj) {
      const existing = obj[child.tagName];
      obj[child.tagName] = Array.isArray(existing) ? [...existing, val] : [existing, val];
    } else {
      obj[child.tagName] = val;
    }
  }
  return obj;
}

export function convertXmlToJson(xmlInput: string): Record<string, unknown> {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlInput, 'application/xml');
  const err = doc.querySelector('parsererror');
  if (err) {
    throw new Error(err.textContent?.split('\n')[0] || 'Invalid XML syntax.');
  }
  const root = doc.documentElement;
  return { [root.tagName]: xmlNodeToObject(root) };
}

// Safe recursive-descent math expression evaluator (NO eval / Function)
export function evaluateMathExpression(expr: string, angleMode: 'deg' | 'rad' = 'deg'): number {
  const normalized = expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√/g, 'sqrt');

  const tokens: string[] = [];
  let i = 0;
  while (i < normalized.length) {
    const ch = normalized[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      while (i < normalized.length && /[0-9.]/.test(normalized[i])) num += normalized[i++];
      if ((num.match(/\./g) || []).length > 1) throw new Error('Invalid number format.');
      tokens.push(num);
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let id = '';
      while (i < normalized.length && /[a-zA-Z]/.test(normalized[i])) id += normalized[i++];
      tokens.push(id.toLowerCase());
      continue;
    }
    if ('+-*/^()%!'.includes(ch)) {
      tokens.push(ch);
      i++;
      continue;
    }
    throw new Error(`Unsupported character: "${ch}"`);
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const toRad = (v: number) => (angleMode === 'deg' ? (v * Math.PI) / 180 : v);
  const fromRad = (v: number) => (angleMode === 'deg' ? (v * 180) / Math.PI : v);

  const factorial = (n: number): number => {
    if (n < 0 || !Number.isInteger(n) || n > 170) throw new Error('Factorial requires integer 0–170.');
    let r = 1;
    for (let k = 2; k <= n; k++) r *= k;
    return r;
  };

  function parseExpression(): number {
    let val = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parsePower();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = consume();
      const rhs = parsePower();
      if (op === '*') val *= rhs;
      else if (op === '/') {
        if (rhs === 0) throw new Error('Division by zero.');
        val /= rhs;
      } else {
        val %= rhs;
      }
    }
    return val;
  }

  function parsePower(): number {
    const base = parseUnary();
    if (peek() === '^') {
      consume();
      return Math.pow(base, parsePower());
    }
    return base;
  }

  function parseUnary(): number {
    if (peek() === '-') {
      consume();
      return -parseUnary();
    }
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    return parsePostfix();
  }

  function parsePostfix(): number {
    let val = parsePrimary();
    while (peek() === '!') {
      consume();
      val = factorial(val);
    }
    return val;
  }

  function parsePrimary(): number {
    const tok = peek();
    if (!tok) throw new Error('Unexpected end of expression.');

    if (/^[0-9.]/.test(tok)) {
      consume();
      const n = Number(tok);
      if (!Number.isFinite(n)) throw new Error('Invalid number.');
      return n;
    }

    if (tok === '(') {
      consume();
      const val = parseExpression();
      if (consume() !== ')') throw new Error('Missing closing parenthesis.');
      return val;
    }

    if (tok === 'pi') {
      consume();
      return Math.PI;
    }
    if (tok === 'e') {
      consume();
      return Math.E;
    }

    if (/^[a-z]+$/.test(tok)) {
      const fn = consume();
      if (consume() !== '(') throw new Error(`Expected "(" after ${fn}.`);
      const arg = parseExpression();
      if (consume() !== ')') throw new Error(`Missing ")" after ${fn} argument.`);
      switch (fn) {
        case 'sin': return Math.sin(toRad(arg));
        case 'cos': return Math.cos(toRad(arg));
        case 'tan': return Math.tan(toRad(arg));
        case 'asin': return fromRad(Math.asin(arg));
        case 'acos': return fromRad(Math.acos(arg));
        case 'atan': return fromRad(Math.atan(arg));
        case 'sqrt': if (arg < 0) throw new Error('Square root of negative number.'); return Math.sqrt(arg);
        case 'cbrt': return Math.cbrt(arg);
        case 'log': if (arg <= 0) throw new Error('Logarithm requires positive input.'); return Math.log10(arg);
        case 'ln': if (arg <= 0) throw new Error('Natural log requires positive input.'); return Math.log(arg);
        case 'abs': return Math.abs(arg);
        case 'exp': return Math.exp(arg);
        case 'floor': return Math.floor(arg);
        case 'ceil': return Math.ceil(arg);
        case 'round': return Math.round(arg);
        default: throw new Error(`Unknown function: ${fn}`);
      }
    }

    throw new Error(`Unexpected token: "${tok}"`);
  }

  const result = parseExpression();
  if (pos < tokens.length) throw new Error(`Unexpected token: "${tokens[pos]}"`);
  if (!Number.isFinite(result)) throw new Error('Result is not finite.');
  return Math.round(result * 1e12) / 1e12;
}
