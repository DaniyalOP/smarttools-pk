export function loadImageFromFile(file: File): Promise<{ img: HTMLImageElement; objectUrl: string }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, objectUrl });
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode this image file. It may be corrupted or unsupported by your browser.'));
    };
    img.src = objectUrl;
  });
}

export function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to encode image output.'));
      },
      mimeType,
      quality
    );
  });
}

export interface ExifEntry {
  label: string;
  value: string;
}

const EXIF_TAGS: Record<number, string> = {
  0x010f: 'Camera Make',
  0x0110: 'Camera Model',
  0x0112: 'Orientation',
  0x011a: 'X Resolution',
  0x011b: 'Y Resolution',
  0x0128: 'Resolution Unit',
  0x0131: 'Software',
  0x0132: 'Date / Time',
  0x829a: 'Exposure Time',
  0x829d: 'F-Number',
  0x8827: 'ISO Speed',
  0x9003: 'Date Taken',
  0x920a: 'Focal Length',
  0xa002: 'Pixel Width (EXIF)',
  0xa003: 'Pixel Height (EXIF)',
};

function readString(view: DataView, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    const code = view.getUint8(offset + i);
    if (code === 0) break;
    if (code >= 32 && code <= 126) out += String.fromCharCode(code);
  }
  return out.trim();
}

export function parseJpegExif(buffer: ArrayBuffer): ExifEntry[] {
  const entries: ExifEntry[] = [];
  const view = new DataView(buffer);
  if (view.byteLength < 12 || view.getUint16(0) !== 0xffd8) {
    return entries;
  }

  let offset = 2;
  while (offset + 4 < view.byteLength) {
    const marker = view.getUint16(offset);
    offset += 2;
    if (marker === 0xffe1) {
      const length = view.getUint16(offset);
      const exifStart = offset + 2;
      if (exifStart + 6 <= view.byteLength && readString(view, exifStart, 4) === 'Exif') {
        const tiffStart = exifStart + 6;
        const littleEndian = view.getUint16(tiffStart) === 0x4949;
        const read16 = (pos: number) => view.getUint16(pos, littleEndian);
        const read32 = (pos: number) => view.getUint32(pos, littleEndian);
        const ifdOffset = tiffStart + read32(tiffStart + 4);

        const parseIfd = (dirStart: number, depth: number) => {
          if (depth > 2 || dirStart + 2 > view.byteLength) return;
          const count = read16(dirStart);
          for (let i = 0; i < count; i++) {
            const entryOffset = dirStart + 2 + i * 12;
            if (entryOffset + 12 > view.byteLength) break;
            const tag = read16(entryOffset);
            const type = read16(entryOffset + 2);
            const valueCount = read32(entryOffset + 4);
            const valueField = entryOffset + 8;

            if (tag === 0x8769) {
              const subOffset = tiffStart + read32(valueField);
              parseIfd(subOffset, depth + 1);
              continue;
            }

            const label = EXIF_TAGS[tag];
            if (!label) continue;

            try {
              if (type === 2) {
                const strOffset = valueCount > 4 ? tiffStart + read32(valueField) : valueField;
                if (strOffset + valueCount <= view.byteLength) {
                  const val = readString(view, strOffset, valueCount);
                  if (val) entries.push({ label, value: val });
                }
              } else if (type === 3 && valueCount === 1) {
                entries.push({ label, value: String(read16(valueField)) });
              } else if (type === 4 && valueCount === 1) {
                entries.push({ label, value: String(read32(valueField)) });
              } else if (type === 5 && valueCount === 1) {
                const ratOffset = tiffStart + read32(valueField);
                if (ratOffset + 8 <= view.byteLength) {
                  const num = read32(ratOffset);
                  const den = read32(ratOffset + 4);
                  if (den > 0) {
                    const display =
                      tag === 0x829a && num < den
                        ? `1/${Math.round(den / num)} s`
                        : tag === 0x829d
                        ? `f/${(num / den).toFixed(1)}`
                        : tag === 0x920a
                        ? `${(num / den).toFixed(1)} mm`
                        : (num / den).toFixed(2);
                    entries.push({ label, value: display });
                  }
                }
              }
            } catch {
              // ignore individual malformed tag
            }
          }
        };

        parseIfd(ifdOffset, 0);
      }
      offset += length;
      break;
    } else if ((marker & 0xff00) !== 0xff00) {
      break;
    } else {
      offset += view.getUint16(offset);
    }
  }
  return entries;
}
