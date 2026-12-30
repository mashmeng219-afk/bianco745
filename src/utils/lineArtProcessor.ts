export type LineArtMode = 'auto' | 'ink' | 'sobel';

export interface LineArtOptions {
  /** Processing style: auto detects dark-bg photos vs light-bg ink drawings */
  mode: LineArtMode;
  /** Threshold / sensitivity from 10 to 95 (higher = bolder/denser blue ink lines) */
  strength: number;
  /** Contrast multiplier from 0.8 to 2.6 */
  contrast: number;
  /** Target vintage blueprint/fountain-pen blue hex ink color */
  inkColor: string;
  /** Remove pale/white background into crisp transparency */
  removeBackground: boolean;
}

const processedCache = new Map<string, string>();

function hexToRgb(hex: string): [number, number, number] {
  const cleaned = hex.replace('#', '').trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return [29, 78, 216]; // #1D4ED8 fallback
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('이미지를 불러오지 못했습니다.'));
    img.src = src;
  });
}

function detectIsDarkBackground(data: Uint8ClampedArray, width: number, height: number): boolean {
  let sum = 0;
  let count = 0;
  const stepX = Math.max(1, Math.floor(width / 24));
  const stepY = Math.max(1, Math.floor(height / 24));

  const sample = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    if (data[idx + 3] < 40) return;
    const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
    sum += lum;
    count += 1;
  };

  for (let x = 0; x < width; x += stepX) {
    sample(x, 0);
    sample(x, height - 1);
  }
  for (let y = 0; y < height; y += stepY) {
    sample(0, y);
    sample(width - 1, y);
  }

  if (count === 0) return false;
  return sum / count < 128;
}

/**
 * Converts any uploaded image (photo, etching, sketch, PNG/JPG) into transparent
 * vintage blueprint / fountain-pen blue line art using Canvas luminance/contrast
 * correction + Sobel 3x3 edge extraction + ink alpha tinting.
 */
export async function processImageToLineArt(
  src: string,
  options: LineArtOptions,
  maxDimension = 760
): Promise<string> {
  const cacheKey = `${src.slice(0, 120)}:${src.length}:${options.mode}:${options.strength}:${options.contrast.toFixed(2)}:${options.inkColor}:${options.removeBackground}`;
  const cached = processedCache.get(cacheKey);
  if (cached) return cached;

  const img = await loadImageElement(src);
  const nw = img.naturalWidth || 1;
  const nh = img.naturalHeight || 1;
  const scale = Math.min(1, maxDimension / Math.max(nw, nh));
  const width = Math.max(1, Math.round(nw * scale));
  const height = Math.max(1, Math.round(nh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return src;

  ctx.drawImage(img, 0, 0, width, height);
  const imgData = ctx.getImageData(0, 0, width, height);
  const srcData = imgData.data;

  // Build normalized grayscale luminance buffer
  const gray = new Float32Array(width * height);
  const alphaIn = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const p = i * 4;
    const rawLum = 0.299 * srcData[p] + 0.587 * srcData[p + 1] + 0.114 * srcData[p + 2];
    // Apply contrast centered around 128
    const contrasted = (rawLum - 128) * options.contrast + 128;
    gray[i] = Math.max(0, Math.min(255, contrasted));
    alphaIn[i] = srcData[p + 3] / 255;
  }

  const effectiveMode: 'ink' | 'sobel' =
    options.mode === 'auto'
      ? detectIsDarkBackground(srcData, width, height)
        ? 'sobel'
        : 'ink'
      : options.mode;

  const [inkR, inkG, inkB] = hexToRgb(options.inkColor);
  const outImg = ctx.createImageData(width, height);
  const out = outImg.data;

  // Strength maps smoothly to threshold / sensitivity
  const tNorm = Math.max(0.08, Math.min(0.95, options.strength / 100));

  if (effectiveMode === 'sobel') {
    // 3x3 Sobel gradient edge detector for turning photographs into delicate fountain-pen etchings
    const cutoff = 18 + (1 - tNorm) * 115; // higher strength -> lower cutoff -> richer strokes
    const gain = 1.45 + tNorm * 1.9;

    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * width + x;
        const tl = gray[(y - 1) * width + (x - 1)];
        const tc = gray[(y - 1) * width + x];
        const tr = gray[(y - 1) * width + (x + 1)];
        const ml = gray[y * width + (x - 1)];
        const mr = gray[y * width + (x + 1)];
        const bl = gray[(y + 1) * width + (x - 1)];
        const bc = gray[(y + 1) * width + x];
        const br = gray[(y + 1) * width + (x + 1)];

        const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
        const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
        const mag = Math.sqrt(gx * gx + gy * gy);

        const p = idx * 4;
        if (mag > cutoff) {
          const edgeAlpha = Math.min(1, ((mag - cutoff) / 145) * gain) * alphaIn[idx];
          // Slightly darken core lines while keeping vintage blueprint hue
          const shade = 0.72 + (1 - edgeAlpha) * 0.28;
          out[p] = Math.round(inkR * shade);
          out[p + 1] = Math.round(inkG * shade);
          out[p + 2] = Math.round(inkB * shade);
          out[p + 3] = Math.round(Math.min(255, edgeAlpha * 255));
        } else {
          // Very faint crosshatch / paper-tone trace on high-luminance highlights for etching feel
          const subtle = (1 - Math.abs(gray[idx] - 200) / 255) * 0.08 * tNorm * alphaIn[idx];
          if (!options.removeBackground && subtle > 0.015) {
            out[p] = inkR;
            out[p + 1] = inkG;
            out[p + 2] = inkB;
            out[p + 3] = Math.round(subtle * 140);
          } else {
            out[p + 3] = 0;
          }
        }
      }
    }
  } else {
    // Ink etching extraction: strips white/pale paper background & maps dark strokes to fountain-pen blue
    const whitePoint = 248 - tNorm * 72; // higher strength captures lighter pen lines
    const darkPoint = Math.max(0, whitePoint - (155 - tNorm * 35));

    for (let i = 0; i < width * height; i++) {
      const p = i * 4;
      const lum = gray[i];
      const a = alphaIn[i];

      if (a < 0.05 || (options.removeBackground && lum >= whitePoint)) {
        out[p + 3] = 0;
        continue;
      }

      const density = Math.max(0, Math.min(1, (whitePoint - lum) / Math.max(1, whitePoint - darkPoint)));
      // Gentle S-curve gives crisp fountain-pen line variation without jagged aliasing
      const inkAlpha = Math.pow(density, 0.78) * a;
      const coreDark = 0.76 + (1 - inkAlpha) * 0.24;

      out[p] = Math.round(inkR * coreDark);
      out[p + 1] = Math.round(inkG * coreDark);
      out[p + 2] = Math.round(inkB * coreDark);
      out[p + 3] = Math.round(inkAlpha * 255);
    }
  }

  ctx.putImageData(outImg, 0, 0);

  let resultUrl = src;
  try {
    const webp = canvas.toDataURL('image/webp', 0.88);
    resultUrl = webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png');
  } catch {
    resultUrl = src;
  }

  if (processedCache.size > 48) {
    const firstKey = processedCache.keys().next().value;
    if (firstKey) processedCache.delete(firstKey);
  }
  processedCache.set(cacheKey, resultUrl);
  return resultUrl;
}

/**
 * Compresses a user-uploaded File to a WebP Data URL (long edge <= 1600px)
 * while preserving alpha transparency (GIF/SVG kept as-is).
 */
export function readUploadedFileAsDataUrl(file: File, maxDimension = 1200, quality = 0.84): Promise<string> {
  const safeMax = Math.min(Math.max(1, maxDimension), 1600);
  const safeQuality = Math.min(Math.max(0.4, quality), 0.92);

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('파일을 읽지 못했습니다.'));
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      if (!raw) {
        reject(new Error('이미지 데이터가 비어 있습니다.'));
        return;
      }
      if (file.type === 'image/gif' || file.type === 'image/svg+xml') {
        resolve(raw);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(raw);
      img.onload = () => {
        const w = img.naturalWidth || 1;
        const h = img.naturalHeight || 1;
        const scale = Math.min(1, safeMax / Math.max(w, h));
        const tw = Math.max(1, Math.round(w * scale));
        const th = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = tw;
        canvas.height = th;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(raw);
          return;
        }
        ctx.drawImage(img, 0, 0, tw, th);
        const mightHaveAlpha =
          file.type === 'image/png' ||
          file.type === 'image/webp' ||
          file.type === 'image/avif' ||
          /\.(png|webp|avif)$/i.test(file.name);
        try {
          const qualities = [safeQuality, 0.72, 0.62, 0.52].filter(
            (q, i, arr) => q <= safeQuality && arr.indexOf(q) === i
          );
          let encoded = '';
          for (const q of qualities) {
            const webp = canvas.toDataURL('image/webp', q);
            if (!webp.startsWith('data:image/webp')) {
              resolve(mightHaveAlpha ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', safeQuality));
              return;
            }
            encoded = webp;
            if (webp.length <= 680_000) {
              break;
            }
          }
          resolve(encoded || raw);
        } catch {
          resolve(raw);
        }
      };
      img.src = raw;
    };
    reader.readAsDataURL(file);
  });
}
