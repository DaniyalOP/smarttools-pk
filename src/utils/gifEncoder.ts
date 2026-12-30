// Lightweight pure-TypeScript animated GIF89a encoder using a uniform 6-6-6 (216-color) web-safe palette
// and standard LZW compression. Zero external dependencies, works reliably in every browser.

function buildPalette(): number[] {
  const palette: number[] = [];
  // 216 web-safe RGB colors + 40 grayscale ramp entries = 256 colors
  for (let r = 0; r < 6; r++) {
    for (let g = 0; g < 6; g++) {
      for (let b = 0; b < 6; b++) {
        palette.push(Math.round((r * 255) / 5), Math.round((g * 255) / 5), Math.round((b * 255) / 5));
      }
    }
  }
  for (let i = 0; i < 40; i++) {
    const v = Math.round((i * 255) / 39);
    palette.push(v, v, v);
  }
  return palette;
}

function mapRgbaToPaletteIndices(data: Uint8ClampedArray, width: number, height: number): Uint8Array {
  const pixels = width * height;
  const indices = new Uint8Array(pixels);
  for (let i = 0; i < pixels; i++) {
    const p = i * 4;
    const r = Math.round((data[p] * 5) / 255);
    const g = Math.round((data[p + 1] * 5) / 255);
    const b = Math.round((data[p + 2] * 5) / 255);
    indices[i] = r * 36 + g * 6 + b;
  }
  return indices;
}

function lzwEncode(indices: Uint8Array, minCodeSize = 8): number[] {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  const maxDictSize = 4096;

  let dict = new Map<number, number>();
  const bytes: number[] = [];
  let bitBuffer = 0;
  let bitCount = 0;

  const emit = (code: number, size: number) => {
    bitBuffer |= code << bitCount;
    bitCount += size;
    while (bitCount >= 8) {
      bytes.push(bitBuffer & 0xff);
      bitBuffer >>= 8;
      bitCount -= 8;
    }
  };

  emit(clearCode, codeSize);

  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const key = (prefix << 8) | k;
    const found = dict.get(key);
    if (found !== undefined) {
      prefix = found;
    } else {
      emit(prefix, codeSize);
      if (nextCode < maxDictSize) {
        dict.set(key, nextCode++);
        if (nextCode > 1 << codeSize && codeSize < 12) {
          codeSize++;
        }
      } else {
        emit(clearCode, codeSize);
        dict = new Map<number, number>();
        codeSize = minCodeSize + 1;
        nextCode = eoiCode + 1;
      }
      prefix = k;
    }
  }

  emit(prefix, codeSize);
  emit(eoiCode, codeSize);
  if (bitCount > 0) bytes.push(bitBuffer & 0xff);

  // Split into GIF sub-blocks (max 255 bytes each)
  const out: number[] = [minCodeSize];
  for (let i = 0; i < bytes.length; i += 255) {
    const chunkLen = Math.min(255, bytes.length - i);
    out.push(chunkLen);
    for (let j = 0; j < chunkLen; j++) {
      out.push(bytes[i + j]);
    }
  }
  out.push(0); // block terminator
  return out;
}

function writeString(arr: number[], str: string) {
  for (let i = 0; i < str.length; i++) arr.push(str.charCodeAt(i));
}

function writeU16(arr: number[], val: number) {
  arr.push(val & 0xff, (val >> 8) & 0xff);
}

export function encodeFramesToGif(frames: ImageData[], delayMs: number): Blob {
  if (frames.length === 0) throw new Error('No frames provided for GIF encoding.');
  const width = frames[0].width;
  const height = frames[0].height;
  const delayCs = Math.max(2, Math.round(delayMs / 10)); // centiseconds
  const palette = buildPalette();

  const out: number[] = [];
  // Header
  writeString(out, 'GIF89a');
  // Logical Screen Descriptor
  writeU16(out, width);
  writeU16(out, height);
  out.push(0xf7, 0x00, 0x00); // Global color table flag + 256 colors (2^(7+1))
  // Global Color Table
  for (let i = 0; i < palette.length; i++) out.push(palette[i]);

  // NETSCAPE2.0 looping extension (infinite loop)
  out.push(0x21, 0xff, 0x0b);
  writeString(out, 'NETSCAPE2.0');
  out.push(0x03, 0x01, 0x00, 0x00, 0x00);

  for (const frame of frames) {
    // Graphic Control Extension
    out.push(0x21, 0xf9, 0x04, 0x04);
    writeU16(out, delayCs);
    out.push(0x00, 0x00);

    // Image Descriptor
    out.push(0x2c);
    writeU16(out, 0);
    writeU16(out, 0);
    writeU16(out, width);
    writeU16(out, height);
    out.push(0x00);

    const indices = mapRgbaToPaletteIndices(frame.data, width, height);
    const lzw = lzwEncode(indices, 8);
    for (let i = 0; i < lzw.length; i++) out.push(lzw[i]);
  }

  // Trailer
  out.push(0x3b);
  return new Blob([new Uint8Array(out)], { type: 'image/gif' });
}
