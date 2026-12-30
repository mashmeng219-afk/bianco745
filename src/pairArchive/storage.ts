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

export function savePairsToStorage(pairs: PairArchiveItem[]): { ok: boolean; error?: string } {
  try {
    localStorage.setItem(PAIR_STORAGE_KEY, JSON.stringify(pairs));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `브라우저 저장 공간(localStorage)이 부족합니다: ${err.message}`
          : 'localStorage 저장에 실패했습니다. 이미지 크기를 줄여 다시 시도해 주세요.',
    };
  }
}

/**
 * Compresses an uploaded image file to a lightweight Base64 Data URL so it
 * persists reliably in localStorage while preserving PNG transparency when needed.
 */
export async function fileToOptimizedDataUrl(
  file: File,
  maxDimension = 1100,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('파일을 읽지 못했습니다.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('이미지 데이터가 비어 있습니다.'));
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
        const scale = Math.min(1, maxDimension / Math.max(w, h));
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

        const isPng = file.type === 'image/png' || file.name.toLowerCase().endsWith('.png');
        try {
          if (isPng) {
            const webp = canvas.toDataURL('image/webp', quality);
            if (webp.startsWith('data:image/webp')) {
              resolve(webp);
              return;
            }
            resolve(canvas.toDataURL('image/png'));
          } else {
            resolve(canvas.toDataURL('image/jpeg', quality));
          }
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
