import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { ADMIN_EMAIL, auth, db, handleFirestoreError, OperationType } from './config';

// Well below Firestore's 1MB document cap (UTF-8 ASCII base64 = 1 byte per char)
export const MEDIA_CHUNK_SIZE = 420_000;
export const FSMEDIA_PREFIX = 'fsmedia:';
export const THUMB_SUFFIX = '__thumb';
export const THUMB_MAX_DIM = 420;
export const THUMB_QUALITY = 0.78;

export type MediaVariant = 'thumb' | 'full';

// Persistent IndexedDB cache for resolved full images and thumbnails
const MEDIA_CACHE_DB = 'bianco_media_cache_v1';
const MEDIA_CACHE_STORE = 'urls';
const MEDIA_CACHE_VERSION = 1;
let mediaCacheDbPromise: Promise<IDBDatabase | null> | null = null;

function openMediaCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (mediaCacheDbPromise) return mediaCacheDbPromise;
  mediaCacheDbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(MEDIA_CACHE_DB, MEDIA_CACHE_VERSION);
      req.onupgradeneeded = () => {
        const database = req.result;
        if (!database.objectStoreNames.contains(MEDIA_CACHE_STORE)) {
          database.createObjectStore(MEDIA_CACHE_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return mediaCacheDbPromise;
}

async function idbCacheGet(key: string): Promise<string | null> {
  const database = await openMediaCacheDb();
  if (!database) return null;
  return new Promise((resolve) => {
    try {
      const tx = database.transaction(MEDIA_CACHE_STORE, 'readonly');
      const req = tx.objectStore(MEDIA_CACHE_STORE).get(key);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbCacheSet(key: string, value: string): Promise<void> {
  const database = await openMediaCacheDb();
  if (!database) return;
  try {
    const tx = database.transaction(MEDIA_CACHE_STORE, 'readwrite');
    tx.objectStore(MEDIA_CACHE_STORE).put(value, key);
  } catch {
    // Best-effort cache write
  }
}

// In-memory resolved URL caches (keyed by mediaId or `${mediaId}__thumb`)
const resolvedMediaCache = new Map<string, string>();
const inflightMediaRequests = new Map<string, Promise<string | null>>();
const knownUploadedMediaIds = new Set<string>();
const missingThumbIds = new Set<string>();
const backfillingThumbIds = new Set<string>();

function isVerifiedAdminSignedIn(): boolean {
  const user = auth.currentUser;
  return Boolean(
    user &&
      user.emailVerified === true &&
      user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );
}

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

function getThumbId(mediaId: string): string {
  const base = mediaId.endsWith(THUMB_SUFFIX) ? mediaId.slice(0, -THUMB_SUFFIX.length) : mediaId;
  // Firestore rule max ID length is 128; leave room for __thumb (7 chars)
  return `${base.slice(0, 120)}${THUMB_SUFFIX}`;
}

/**
 * Compresses a data URL on canvas (long edge <= maxDimension, WebP) while preserving transparency.
 * Leaves SVG/GIF untouched.
 */
async function compressDataUrlIfHuge(
  dataUrl: string,
  maxDimension = 1600,
  quality = 0.82
): Promise<string> {
  if (!dataUrl.startsWith('data:image/')) return dataUrl;
  if (dataUrl.startsWith('data:image/svg') || dataUrl.startsWith('data:image/gif')) {
    return dataUrl;
  }
  // Skip re-encoding already compact images (under ~320KB)
  if (dataUrl.length < 320_000) return dataUrl;
  if (typeof document === 'undefined') return dataUrl;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        let { naturalWidth: w, naturalHeight: h } = img;
        if (!w || !h) {
          resolve(dataUrl);
          return;
        }
        const scale = Math.min(1, maxDimension / Math.max(w, h));
        w = Math.max(1, Math.round(w * scale));
        h = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        // WebP supports alpha natively so transparent backgrounds remain transparent
        const webp = canvas.toDataURL('image/webp', quality);
        if (webp.startsWith('data:image/webp') && webp.length < dataUrl.length) {
          resolve(webp);
          return;
        }
        const jpeg = canvas.toDataURL('image/jpeg', quality);
        if (jpeg.length < dataUrl.length && !dataUrl.startsWith('data:image/png')) {
          resolve(jpeg);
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
 * Generates a lightweight WebP thumbnail preserving alpha transparency.
 * Never mutates or deletes the original image.
 */
export async function generateThumbnailDataUrl(
  dataUrl: string,
  maxDimension = THUMB_MAX_DIM,
  quality = THUMB_QUALITY
): Promise<string | null> {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return null;
  if (dataUrl.startsWith('data:image/svg') || dataUrl.startsWith('data:image/gif')) {
    return null;
  }
  if (typeof document === 'undefined') return null;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const nw = img.naturalWidth;
        const nh = img.naturalHeight;
        if (!nw || !nh) {
          resolve(null);
          return;
        }
        // If already tiny in both size and dimensions, skip creating a duplicate thumbnail
        if (Math.max(nw, nh) <= maxDimension && dataUrl.length < 48_000) {
          resolve(dataUrl);
          return;
        }
        const scale = Math.min(1, maxDimension / Math.max(nw, nh));
        const w = Math.max(1, Math.round(nw * scale));
        const h = Math.max(1, Math.round(nh * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        // WebP keeps full alpha transparency at compact size
        const webp = canvas.toDataURL('image/webp', quality);
        if (webp.startsWith('data:image/webp')) {
          resolve(webp.length < dataUrl.length ? webp : dataUrl);
          return;
        }
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

async function writeMediaChunksAndMeta(
  mediaId: string,
  dataUrl: string,
  name: string,
  mimeType: string
): Promise<void> {
  const chunks = splitIntoChunks(dataUrl, MEDIA_CHUNK_SIZE);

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
    name: name.slice(0, 300),
    size: dataUrl.length,
    chunkCount: chunks.length,
    updatedAt: serverTimestamp(),
  });

  knownUploadedMediaIds.add(mediaId);
  resolvedMediaCache.set(mediaId, dataUrl);
  idbCacheSet(mediaId, dataUrl).catch(() => {});
}

async function backfillThumbnailInBackground(mediaId: string, originalDataUrl: string): Promise<void> {
  const thumbId = getThumbId(mediaId);
  if (backfillingThumbIds.has(thumbId) || knownUploadedMediaIds.has(thumbId)) return;
  backfillingThumbIds.add(thumbId);

  try {
    const thumbDataUrl = await generateThumbnailDataUrl(originalDataUrl);
    if (!thumbDataUrl) return;

    resolvedMediaCache.set(thumbId, thumbDataUrl);
    await idbCacheSet(thumbId, thumbDataUrl);

    // Only verified admin can persist the generated sibling thumbnail to Firestore.
    // The original document (/media/{mediaId}) is never modified or deleted.
    if (isVerifiedAdminSignedIn()) {
      await writeMediaChunksAndMeta(
        thumbId,
        thumbDataUrl,
        `${mediaId}_thumb.webp`,
        parseMimeFromDataUrl(thumbDataUrl)
      );
      missingThumbIds.delete(thumbId);
    }
  } catch (err) {
    console.warn('Background thumbnail backfill skipped:', thumbId, err);
  } finally {
    backfillingThumbIds.delete(thumbId);
  }
}

/**
 * Uploads a data URL image into Firestore chunked storage (/media/{id}/chunks/{idx})
 * plus a lightweight sibling thumbnail (/media/{id}__thumb), returning "fsmedia:{id}".
 * Skips redundant getDoc existence checks once a mediaId is already known in memory.
 */
export async function uploadDataUrlToFsMedia(
  rawDataUrl: string,
  options?: {
    id?: string;
    name?: string;
    mimeType?: string;
    skipIfExists?: boolean;
    skipThumbnail?: boolean;
  }
): Promise<string> {
  const optimized = await compressDataUrlIfHuge(rawDataUrl);
  const mediaId = options?.id
    ? sanitizeFirestoreId(options.id, 'media')
    : hashStringId(optimized, 'media');
  const refStr = `${FSMEDIA_PREFIX}${mediaId}`;

  if (options?.skipIfExists !== false && knownUploadedMediaIds.has(mediaId)) {
    return refStr;
  }

  if (options?.skipIfExists !== false) {
    try {
      const existing = await getDoc(doc(db, 'media', mediaId));
      if (existing.exists()) {
        knownUploadedMediaIds.add(mediaId);
        resolvedMediaCache.set(mediaId, optimized);
        idbCacheSet(mediaId, optimized).catch(() => {});
        // Ensure sibling thumbnail exists for legacy assets without modifying original
        if (!options?.skipThumbnail && !mediaId.endsWith(THUMB_SUFFIX)) {
          backfillThumbnailInBackground(mediaId, optimized).catch(() => {});
        }
        return refStr;
      }
    } catch {
      // Proceed to write attempt; handleFirestoreError surfaces real errors below
    }
  }

  const mimeType = options?.mimeType || parseMimeFromDataUrl(optimized);
  try {
    await writeMediaChunksAndMeta(mediaId, optimized, options?.name || mediaId, mimeType);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `media/${mediaId}`);
  }

  // Generate & store sibling thumbnail in the background (non-blocking for faster save reflection)
  if (!options?.skipThumbnail && !mediaId.endsWith(THUMB_SUFFIX)) {
    backfillThumbnailInBackground(mediaId, optimized).catch(() => {});
  }

  return refStr;
}

async function fetchMediaDocUrl(mediaId: string): Promise<string | null> {
  const mem = resolvedMediaCache.get(mediaId);
  if (mem) return mem;

  const inflight = inflightMediaRequests.get(mediaId);
  if (inflight) return inflight;

  const promise = (async () => {
    try {
      // 1. Check persistent IndexedDB cache first (0 Firestore reads on repeat visits)
      const localCached = await idbCacheGet(mediaId);
      if (localCached) {
        resolvedMediaCache.set(mediaId, localCached);
        return localCached;
      }

      // 2. Fetch Firestore meta + chunks
      const metaSnap = await getDoc(doc(db, 'media', mediaId));
      if (!metaSnap.exists()) return null;
      knownUploadedMediaIds.add(mediaId);

      const chunksSnap = await getDocs(collection(db, 'media', mediaId, 'chunks'));
      if (chunksSnap.empty) return null;
      const ordered = chunksSnap.docs
        .map((d) => d.data() as { index?: number; data?: string })
        .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
      const fullDataUrl = ordered.map((c) => c.data ?? '').join('');
      if (!fullDataUrl) return null;

      resolvedMediaCache.set(mediaId, fullDataUrl);
      idbCacheSet(mediaId, fullDataUrl).catch(() => {});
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

/**
 * Resolves a "fsmedia:{id}" reference into a usable data URL.
 * - variant === 'thumb': tries sibling `${mediaId}__thumb` first; for legacy images lacking
 *   a thumbnail, fetches original once, derives a transparent WebP thumbnail, caches locally,
 *   and backfills `${mediaId}__thumb` in background when signed in as admin (never deleting original).
 * - variant === 'full': fetches full-resolution image.
 */
export async function resolveFsMediaUrl(
  refOrId: string,
  options?: { variant?: MediaVariant }
): Promise<string | null> {
  const mediaId = isFsMediaRef(refOrId) ? extractFsMediaId(refOrId) : refOrId.trim();
  if (!mediaId) return null;

  const variant: MediaVariant = options?.variant ?? 'full';

  if (variant === 'thumb' && !mediaId.endsWith(THUMB_SUFFIX)) {
    const thumbId = getThumbId(mediaId);

    const memThumb = resolvedMediaCache.get(thumbId);
    if (memThumb) return memThumb;

    // If full image is already in memory, derive thumbnail instantaneously without network read
    const memFull = resolvedMediaCache.get(mediaId);
    if (memFull) {
      const derived = await generateThumbnailDataUrl(memFull);
      if (derived) {
        resolvedMediaCache.set(thumbId, derived);
        idbCacheSet(thumbId, derived).catch(() => {});
        return derived;
      }
      return memFull;
    }

    const idbThumb = await idbCacheGet(thumbId);
    if (idbThumb) {
      resolvedMediaCache.set(thumbId, idbThumb);
      return idbThumb;
    }

    if (!missingThumbIds.has(thumbId)) {
      const remoteThumb = await fetchMediaDocUrl(thumbId);
      if (remoteThumb) return remoteThumb;
      missingThumbIds.add(thumbId);
    }

    // Legacy asset without thumbnail doc yet: fetch original once & derive/backfill thumbnail
    const original = await fetchMediaDocUrl(mediaId);
    if (!original) return null;
    const derived = await generateThumbnailDataUrl(original);
    if (derived) {
      resolvedMediaCache.set(thumbId, derived);
      idbCacheSet(thumbId, derived).catch(() => {});
      if (isVerifiedAdminSignedIn()) {
        backfillThumbnailInBackground(mediaId, original).catch(() => {});
      }
      return derived;
    }
    return original;
  }

  return fetchMediaDocUrl(mediaId);
}

export function getCachedFsMediaUrl(refOrId: string, variant: MediaVariant = 'full'): string | null {
  const mediaId = isFsMediaRef(refOrId) ? extractFsMediaId(refOrId) : refOrId.trim();
  if (!mediaId) return null;
  if (variant === 'thumb' && !mediaId.endsWith(THUMB_SUFFIX)) {
    return resolvedMediaCache.get(getThumbId(mediaId)) ?? resolvedMediaCache.get(mediaId) ?? null;
  }
  return resolvedMediaCache.get(mediaId) ?? null;
}

/**
 * Recursively walks any plain object/array and replaces embedded `data:image/...` strings
 * with chunked `fsmedia:{id}` references so no Firestore document ever exceeds 1MB.
 * Existing `fsmedia:{id}` strings pass through instantaneously with 0 network reads.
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
 * Recursively resolves `fsmedia:{id}` strings back to data URLs when explicitly requested.
 * Note: Main views now keep `fsmedia:{id}` refs intact in state and resolve lazily per visible <img>.
 */
export async function hydrateFsMediaRefsInValue<T>(
  value: T,
  options?: { variant?: MediaVariant }
): Promise<T> {
  if (typeof value === 'string') {
    if (isFsMediaRef(value)) {
      const resolved = await resolveFsMediaUrl(value, options);
      return (resolved ?? '') as unknown as T;
    }
    return value;
  }
  if (Array.isArray(value)) {
    const out = await Promise.all(value.map((item) => hydrateFsMediaRefsInValue(item, options)));
    return out as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = await hydrateFsMediaRefsInValue(v, options);
    }
    return out as T;
  }
  return value;
}

/** Pre-seed memory + IDB cache right after local image upload so UI updates in 0ms */
export function primeMediaCache(refOrId: string, dataUrl: string): void {
  const mediaId = isFsMediaRef(refOrId) ? extractFsMediaId(refOrId) : refOrId.trim();
  if (!mediaId || !dataUrl) return;
  resolvedMediaCache.set(mediaId, dataUrl);
  idbCacheSet(mediaId, dataUrl).catch(() => {});
}
