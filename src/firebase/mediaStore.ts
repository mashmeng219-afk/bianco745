import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './config';

// Well below Firestore's 1MB document cap (UTF-8 ASCII base64 = 1 byte per char)
export const MEDIA_CHUNK_SIZE = 420_000;
export const FSMEDIA_PREFIX = 'fsmedia:';

// In-memory resolved URL cache (mediaId -> dataUrl / blobUrl)
const resolvedMediaCache = new Map<string, string>();
const inflightMediaRequests = new Map<string, Promise<string | null>>();

export function isFsMediaRef(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.startsWith(FSMEDIA_PREFIX);
}

export function extractFsMediaId(value: string): string {
  return value.slice(FSMEDIA_PREFIX.length).trim();
}

export function sanitizeFirestoreId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').slice(0, 120);
  if (cleaned && /^[a-zA-Z0-9_-]+$/.test(cleaned)) {
    return cleaned;
  }
  return `${fallbackPrefix}_${Date.now().toString(36)}`;
}

/** Deterministic FNV-1a-based ID so identical images aren't uploaded twice */
function hashStringId(input: string, prefix = 'm'): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  const step = Math.max(1, Math.floor(input.length / 4096));
  for (let i = 0; i < input.length; i += step) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const lenHex = input.length.toString(36);
  return sanitizeFirestoreId(
    `${prefix}_${(h1 >>> 0).toString(36)}_${(h2 >>> 0).toString(36)}_${lenHex}`,
    prefix
  );
}

function splitIntoChunks(str: string, chunkSize = MEDIA_CHUNK_SIZE): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < str.length; i += chunkSize) {
    chunks.push(str.slice(i, i + chunkSize));
  }
  return chunks.length > 0 ? chunks : [''];
}

function parseMimeFromDataUrl(dataUrl: string): string {
  const match = dataUrl.match(/^data:([^;,]+)[;,]/i);
  return match?.[1] || 'image/webp';
}

/**
 * Resizes images with long edge > 1600px and re-encodes to WebP while preserving
 * alpha transparency. Steps quality down if the payload stays large so Firestore
 * chunk counts stay minimal under the 1MiB per-document limit.
 * Leaves static SVG/GIF untouched.
 */
async function compressDataUrlIfHuge(dataUrl: string, maxDimension = 1600): Promise<string> {
  if (!dataUrl.startsWith('data:image/')) return dataUrl;
  if (dataUrl.startsWith('data:image/svg') || dataUrl.startsWith('data:image/gif')) {
    return dataUrl;
  }
  if (typeof document === 'undefined') return dataUrl;

  const safeMax = Math.min(Math.max(1, maxDimension), 1600);
  const isTransparentFriendly =
    dataUrl.startsWith('data:image/png') ||
    dataUrl.startsWith('data:image/webp') ||
    dataUrl.startsWith('data:image/avif');

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const origW = img.naturalWidth;
        const origH = img.naturalHeight;
        if (!origW || !origH) {
          resolve(dataUrl);
          return;
        }
        const needsResize = Math.max(origW, origH) > safeMax;
        const needsCompress = dataUrl.length >= 240_000;
        if (!needsResize && !needsCompress) {
          resolve(dataUrl);
          return;
        }

        const scale = Math.min(1, safeMax / Math.max(origW, origH));
        const w = Math.max(1, Math.round(origW * scale));
        const h = Math.max(1, Math.round(origH * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);

        // WebP supports RGBA alpha transparency natively; step down quality if still large
        const qualities = [0.82, 0.72, 0.62, 0.52];
        let bestWebp = '';
        for (const q of qualities) {
          const webp = canvas.toDataURL('image/webp', q);
          if (!webp.startsWith('data:image/webp')) {
            bestWebp = '';
            break;
          }
          bestWebp = webp;
          if (webp.length <= 650_000) {
            break;
          }
        }
        if (bestWebp && (needsResize || bestWebp.length < dataUrl.length)) {
          resolve(bestWebp);
          return;
        }

        // Fallback only for opaque formats (never force JPEG on PNG/WebP/AVIF to preserve alpha)
        if (!isTransparentFriendly) {
          for (const q of qualities) {
            const jpeg = canvas.toDataURL('image/jpeg', q);
            if (needsResize || jpeg.length < dataUrl.length) {
              if (jpeg.length <= 650_000 || q === 0.52) {
                resolve(jpeg);
                return;
              }
            }
          }
        } else if (needsResize) {
          const png = canvas.toDataURL('image/png');
          resolve(png.length < dataUrl.length ? png : dataUrl);
          return;
        }

        resolve(dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/**
 * Uploads a data URL image into Firestore chunked storage (/media/{id}/chunks/{idx})
 * and returns a compact "fsmedia:{id}" reference string.
 * Skips re-upload when the same media ID already exists (idempotent & quota-safe).
 */
export async function uploadDataUrlToFsMedia(
  rawDataUrl: string,
  options?: { id?: string; name?: string; mimeType?: string; skipIfExists?: boolean }
): Promise<string> {
  const optimized = await compressDataUrlIfHuge(rawDataUrl, 1600);
  const mediaId = options?.id
    ? sanitizeFirestoreId(options.id, 'media')
    : hashStringId(optimized, 'media');
  const refStr = `${FSMEDIA_PREFIX}${mediaId}`;

  if (options?.skipIfExists !== false) {
    try {
      const existing = await getDoc(doc(db, 'media', mediaId));
      if (existing.exists()) {
        resolvedMediaCache.set(mediaId, optimized);
        return refStr;
      }
    } catch {
      // Proceed to write attempt; handleFirestoreError will surface real errors below
    }
  }

  const mimeType = parseMimeFromDataUrl(optimized) || options?.mimeType || 'image/webp';
  const chunks = splitIntoChunks(optimized, MEDIA_CHUNK_SIZE);

  // Batch chunks in safe groups (max 10 docs per batch to stay well under 10MB batch limit)
  try {
    for (let i = 0; i < chunks.length; i += 8) {
      const batch = writeBatch(db);
      const slice = chunks.slice(i, i + 8);
      slice.forEach((chunkData, offset) => {
        const idx = i + offset;
        batch.set(doc(db, 'media', mediaId, 'chunks', String(idx)), {
          index: idx,
          data: chunkData,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }

    await setDoc(doc(db, 'media', mediaId), {
      id: mediaId,
      mimeType,
      name: (options?.name || mediaId).slice(0, 300),
      size: optimized.length,
      chunkCount: chunks.length,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `media/${mediaId}`);
  }

  resolvedMediaCache.set(mediaId, optimized);
  return refStr;
}

/**
 * Resolves a "fsmedia:{id}" reference into a usable data URL by fetching and joining chunks.
 * Uses an in-memory cache + request deduplication so repeated renders cost 0 extra reads.
 */
export async function resolveFsMediaUrl(refOrId: string): Promise<string | null> {
  const mediaId = isFsMediaRef(refOrId) ? extractFsMediaId(refOrId) : refOrId.trim();
  if (!mediaId) return null;

  const cached = resolvedMediaCache.get(mediaId);
  if (cached) return cached;

  const inflight = inflightMediaRequests.get(mediaId);
  if (inflight) return inflight;

  const promise = (async () => {
    try {
      const metaSnap = await getDoc(doc(db, 'media', mediaId));
      if (!metaSnap.exists()) return null;
      const chunksSnap = await getDocs(collection(db, 'media', mediaId, 'chunks'));
      if (chunksSnap.empty) return null;
      const ordered = chunksSnap.docs
        .map((d) => d.data() as { index?: number; data?: string })
        .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
      const fullDataUrl = ordered.map((c) => c.data ?? '').join('');
      if (!fullDataUrl) return null;
      resolvedMediaCache.set(mediaId, fullDataUrl);
      return fullDataUrl;
    } catch (error) {
      console.error('Failed to resolve fsmedia asset:', mediaId, error);
      return null;
    } finally {
      inflightMediaRequests.delete(mediaId);
    }
  })();

  inflightMediaRequests.set(mediaId, promise);
  return promise;
}

export function getCachedFsMediaUrl(refOrId: string): string | null {
  const mediaId = isFsMediaRef(refOrId) ? extractFsMediaId(refOrId) : refOrId.trim();
  return resolvedMediaCache.get(mediaId) ?? null;
}

/**
 * Recursively walks any plain object/array and replaces embedded `data:image/...` strings
 * with chunked `fsmedia:{id}` references so no Firestore document ever exceeds 1MB.
 */
export async function externalizeDataUrlsInValue<T>(value: T): Promise<T> {
  if (typeof value === 'string') {
    if (value.startsWith('data:image/')) {
      return (await uploadDataUrlToFsMedia(value)) as unknown as T;
    }
    return value;
  }
  if (Array.isArray(value)) {
    const out = await Promise.all(value.map((item) => externalizeDataUrlsInValue(item)));
    return out as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      out[k] = await externalizeDataUrlsInValue(v);
    }
    return out as T;
  }
  return value;
}

/**
 * Recursively resolves `fsmedia:{id}` strings back to data URLs inside small structures
 * (such as BlueprintPair, PairArchiveItem, and LetterIntro) so existing <img> tags work
 * identically with zero layout or component churn.
 */
export async function hydrateFsMediaRefsInValue<T>(value: T): Promise<T> {
  if (typeof value === 'string') {
    if (isFsMediaRef(value)) {
      const resolved = await resolveFsMediaUrl(value);
      return (resolved ?? '') as unknown as T;
    }
    return value;
  }
  if (Array.isArray(value)) {
    const out = await Promise.all(value.map((item) => hydrateFsMediaRefsInValue(item)));
    return out as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = await hydrateFsMediaRefsInValue(v);
    }
    return out as T;
  }
  return value;
}
