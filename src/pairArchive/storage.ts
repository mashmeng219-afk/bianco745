import { PairArchiveItem } from './types';
import { INITIAL_PAIR_ARCHIVE } from './seedPairs';

const PAIR_STORAGE_KEY = 'bianco_analog_pair_archive_v1';

export function loadPairsFromStorage(): PairArchiveItem[] {
  try {
    const raw = localStorage.getItem(PAIR_STORAGE_KEY);
    if (!raw) return INITIAL_PAIR_ARCHIVE;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return INITIAL_PAIR_ARCHIVE;
    }
    return parsed as PairArchiveItem[];
  } catch {
    return INITIAL_PAIR_ARCHIVE;
  }
}

/**
 * Compresses an uploaded image file to WebP (long edge <= 1600px) while
 * preserving alpha transparency. Keeps animated GIF and SVG files as-is.
 */
function encodeCanvasWebpWithStepDown(
  canvas: HTMLCanvasElement,
  preferredFallbackMime: 'image/png' | 'image/jpeg',
  initialQuality: number
): string {
  const qualities = [initialQuality, 0.72, 0.62, 0.52].filter(
    (q, i, arr) => q <= initialQuality && arr.indexOf(q) === i
  );
  let lastResult = '';
  for (const q of qualities) {
    const webp = canvas.toDataURL('image/webp', q);
    if (!webp.startsWith('data:image/webp')) {
      return preferredFallbackMime === 'image/png'
        ? canvas.toDataURL('image/png')
        : canvas.toDataURL('image/jpeg', initialQuality);
    }
    lastResult = webp;
    if (webp.length <= 680_000) {
      return webp;
    }
  }
  return lastResult;
}

export async function fileToOptimizedDataUrl(
  file: File,
  maxDimension = 1600,
  quality = 0.82
): Promise<string> {
  const safeMax = Math.min(Math.max(1, maxDimension), 1600);
  const safeQuality = Math.min(Math.max(0.4, quality), 0.92);

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('파일을 읽지 못했습니다.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('이미지 데이터가 비어 있습니다.'));
        return;
      }

      if (file.type === 'image/gif' || file.type === 'image/svg+xml') {
        resolve(dataUrl);
        return;
      }

      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        if (!w || !h) {
          resolve(dataUrl);
          return;
        }
        const scale = Math.min(1, safeMax / Math.max(w, h));
        const tw = Math.max(1, Math.round(w * scale));
        const th = Math.max(1, Math.round(h * scale));

        const canvas = document.createElement('canvas');
        canvas.width = tw;
        canvas.height = th;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, tw, th);

        const mightHaveAlpha =
          file.type === 'image/png' ||
          file.type === 'image/webp' ||
          file.type === 'image/avif' ||
          /\.(png|webp|avif)$/i.test(file.name);
        try {
          resolve(
            encodeCanvasWebpWithStepDown(
              canvas,
              mightHaveAlpha ? 'image/png' : 'image/jpeg',
              safeQuality
            )
          );
        } catch {
          resolve(dataUrl);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function generatePairId(): string {
  return `pair-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
