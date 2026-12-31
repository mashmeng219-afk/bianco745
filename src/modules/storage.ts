import {
  ArchiveState,
  DuplicateStrategy,
  LogCoverMeta,
  LogImportIssue,
  LogMemory,
  LogSortMode,
  LogTurn,
  SeriesLog,
  SeriesVolume,
  StorageAdapter,
  StoredAssetRecord,
} from '../types';
import {
  extractFsMediaId,
  generateThumbnailDataUrl,
  isFsMediaRef,
  resolveFsMediaUrl,
  uploadDataUrlToFsMedia,
} from '../firebase/mediaStore';
import { ADMIN_EMAIL, auth } from '../firebase/config';

const DB_NAME = 'folio_archive_assets_v1';
const DB_VERSION = 2;
const STORE_NAME = 'assets';
const STATE_STORE = 'state';
const STATE_RECORD_KEY = 'archive_state';

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // 20MB
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/svg+xml',
]);

// In-memory blob URL cache for instant, flicker-free rendering
const blobUrlCache = new Map<string, string>();
let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STATE_STORE)) {
        db.createObjectStore(STATE_STORE, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('IndexedDB를 열 수 없습니다.'));
    };
  });
  return dbPromise;
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

async function detectTransparency(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D
): Promise<boolean> {
  try {
    const sampleW = Math.min(64, canvas.width);
    const sampleH = Math.min(64, canvas.height);
    const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 250) return true;
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Validates MIME & size, compresses/converts raster images to WebP client-side
 * via <canvas> while preserving transparency when needed.
 */
async function processImageFile(
  file: File,
  options?: { maxDimension?: number; quality?: number }
): Promise<{ blob: Blob; mimeType: string; name: string }> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('지원하지 않는 이미지 형식입니다. PNG, JPG, WebP, GIF, AVIF, SVG 파일을 업로드하세요.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('이미지 크기는 20MB 이하여야 합니다.');
  }

  // Preserve animated GIFs and SVGs as-is
  if (file.type === 'image/gif' || file.type === 'image/svg+xml') {
    return { blob: file, mimeType: file.type, name: file.name };
  }

  const maxDimension = options?.maxDimension ?? 1600;
  const quality = options?.quality ?? 0.84;

  return new Promise((resolve) => {
    const tempUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = async () => {
      try {
        let { naturalWidth: w, naturalHeight: h } = img;
        if (w > maxDimension || h > maxDimension) {
          const ratio = Math.min(maxDimension / w, maxDimension / h);
          w = Math.max(1, Math.round(w * ratio));
          h = Math.max(1, Math.round(h * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(tempUrl);
          resolve({ blob: file, mimeType: file.type, name: file.name });
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);

        const hasAlpha =
          file.type === 'image/png' || file.type === 'image/webp'
            ? await detectTransparency(canvas, ctx)
            : false;

        // WebP supports transparency natively; keep PNG fallback if toBlob fails
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(tempUrl);
            if (!blob || (blob.size > file.size && file.type === 'image/webp')) {
              resolve({ blob: file, mimeType: file.type, name: file.name });
              return;
            }
            const ext = hasAlpha && blob.type === 'image/png' ? 'png' : 'webp';
            const cleanName = file.name.replace(/\.[^.]+$/, '') + `.${ext}`;
            resolve({ blob, mimeType: blob.type || 'image/webp', name: cleanName });
          },
          'image/webp',
          hasAlpha ? Math.min(0.92, quality + 0.04) : quality
        );
      } catch {
        URL.revokeObjectURL(tempUrl);
        resolve({ blob: file, mimeType: file.type, name: file.name });
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(tempUrl);
      resolve({ blob: file, mimeType: file.type, name: file.name });
    };
    img.src = tempUrl;
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(dataUrl: string, fallbackMime = 'image/webp'): Promise<Blob> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return blob.type ? blob : new Blob([blob], { type: fallbackMime });
}

/**
 * Default IndexedDB StorageAdapter.
 * Replace or wrap `storageAdapter.uploadImage` to plug in Cloudflare R2, S3,
 * or Firebase Storage without rewriting any UI component.
 */
export const storageAdapter: StorageAdapter = {
  async uploadImage(file, options) {
    const processed = await processImageFile(file, options);
    const assetId = generateId('img');
    const record: StoredAssetRecord = {
      id: assetId,
      mimeType: processed.mimeType,
      name: processed.name,
      size: processed.blob.size,
      createdAt: new Date().toISOString(),
      blob: processed.blob,
    };

    const previewUrl = URL.createObjectURL(processed.blob);
    blobUrlCache.set(assetId, previewUrl);

    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    // When verified admin uploads an image, mirror it to chunked Firestore media store for guests
    const currentUser = auth.currentUser;
    if (
      currentUser &&
      currentUser.emailVerified === true &&
      currentUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
    ) {
      blobToDataUrl(processed.blob)
        .then((dataUrl) =>
          uploadDataUrlToFsMedia(dataUrl, {
            id: assetId,
            name: processed.name,
            mimeType: processed.mimeType,
            skipIfExists: false,
          })
        )
        .catch((err) => {
          console.error('Failed to mirror uploaded image to Firestore:', err);
        });
    }

    return {
      assetId,
      previewUrl,
      mimeType: record.mimeType,
      size: record.size,
      name: record.name,
    };
  },

  async getAssetBlob(assetId) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(assetId);
      req.onsuccess = () => {
        const record = req.result as StoredAssetRecord | undefined;
        resolve(record?.blob ?? null);
      };
      req.onerror = () => reject(req.error);
    });
  },

  async getAssetUrl(assetId, options) {
    const variant = options?.variant ?? 'full';
    const cleanId = isFsMediaRef(assetId) ? extractFsMediaId(assetId) : assetId;
    const cacheKey = variant === 'thumb' ? `${cleanId}__thumb` : cleanId;

    if (blobUrlCache.has(cacheKey)) {
      return blobUrlCache.get(cacheKey)!;
    }

    if (!isFsMediaRef(assetId)) {
      const blob = await storageAdapter.getAssetBlob(cleanId);
      if (blob) {
        if (variant === 'thumb') {
          try {
            const dataUrl = await blobToDataUrl(blob);
            const thumb = await generateThumbnailDataUrl(dataUrl);
            if (thumb) {
              blobUrlCache.set(cacheKey, thumb);
              return thumb;
            }
          } catch {
            // Fall through to full blob URL
          }
        }
        const url = URL.createObjectURL(blob);
        blobUrlCache.set(cleanId, url);
        return url;
      }
    }

    // Guest browser or cloud-only asset fallback -> fetch thumb/full from Firestore + IDB cache
    const remoteUrl = await resolveFsMediaUrl(cleanId, { variant });
    if (remoteUrl) {
      blobUrlCache.set(cacheKey, remoteUrl);
      return remoteUrl;
    }
    return null;
  },

  async deleteAsset(assetId) {
    const cached = blobUrlCache.get(assetId);
    if (cached) {
      URL.revokeObjectURL(cached);
      blobUrlCache.delete(assetId);
    }
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(assetId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  async listAssetIds() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAllKeys();
      req.onsuccess = () => resolve((req.result as string[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  },

  async exportAllAssetsAsBase64() {
    const db = await openDB();
    const records: StoredAssetRecord[] = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as StoredAssetRecord[]) ?? []);
      req.onerror = () => reject(req.error);
    });

    const out: Record<string, { mimeType: string; name: string; dataUrl: string }> = {};
    for (const r of records) {
      out[r.id] = {
        mimeType: r.mimeType,
        name: r.name,
        dataUrl: await blobToDataUrl(r.blob),
      };
    }
    return out;
  },

  async importAssetsFromBase64(assets) {
    const db = await openDB();
    const entries = Object.entries(assets);
    for (const [id, item] of entries) {
      const blob = await dataUrlToBlob(item.dataUrl, item.mimeType);
      const record: StoredAssetRecord = {
        id,
        mimeType: item.mimeType || blob.type,
        name: item.name || `${id}.webp`,
        size: blob.size,
        createdAt: new Date().toISOString(),
        blob,
      };
      const prevUrl = blobUrlCache.get(id);
      if (prevUrl) URL.revokeObjectURL(prevUrl);
      blobUrlCache.set(id, URL.createObjectURL(blob));

      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
  },
};

function normalizeProfileToDossier(
  rawInput: unknown,
  idx: number
): ArchiveState['profiles'][number] {
  const raw = (rawInput && typeof rawInput === 'object' ? rawInput : {}) as Record<string, unknown>;
  const code =
    typeof raw.code === 'string' && raw.code.trim()
      ? raw.code
      : `#${String(idx + 1).padStart(3, '0')}`;

  if ('artworkAssetId' in raw || 'age' in raw || 'personality' in raw) {
    const partnerRaw = raw.partner && typeof raw.partner === 'object'
      ? (raw.partner as Record<string, unknown>)
      : null;
    const gallery = Array.isArray(raw.gallery)
      ? (raw.gallery as ArchiveState['profiles'][number]['gallery'])
      : [];
    const linked = Array.isArray(raw.linkedSeriesIds)
      ? raw.linkedSeriesIds.map(String)
      : [];
    return {
      id: typeof raw.id === 'string' && raw.id ? raw.id : `char-${idx + 1}`,
      sortOrder: typeof raw.sortOrder === 'number' ? raw.sortOrder : idx,
      code,
      name: typeof raw.name === 'string' ? raw.name : '[캐릭터 이름]',
      engName: typeof raw.engName === 'string' ? raw.engName : 'CHARACTER',
      age: typeof raw.age === 'string' ? raw.age : '[나이]',
      personality: typeof raw.personality === 'string' ? raw.personality : '[성격]',
      role: typeof raw.role === 'string' ? raw.role : '[역할 / 키워드]',
      bio: typeof raw.bio === 'string' ? raw.bio : '[소개]',
      relationNote: typeof raw.relationNote === 'string' ? raw.relationNote : '',
      tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
      accentColor: typeof raw.accentColor === 'string' ? raw.accentColor : '#2563EB',
      artworkAssetId: typeof raw.artworkAssetId === 'string' ? raw.artworkAssetId : null,
      artworkCrop:
        raw.artworkCrop && typeof raw.artworkCrop === 'object'
          ? (raw.artworkCrop as { zoom: number; panX: number; panY: number })
          : { zoom: 1, panX: 0, panY: 0 },
      fullBodyAssetId: typeof raw.fullBodyAssetId === 'string' ? raw.fullBodyAssetId : null,
      fullBodyCrop:
        raw.fullBodyCrop && typeof raw.fullBodyCrop === 'object'
          ? (raw.fullBodyCrop as { zoom: number; panX: number; panY: number })
          : { zoom: 1, panX: 0, panY: 0 },
      pairLabel: typeof raw.pairLabel === 'string' ? raw.pairLabel : '[페어명]',
      partner: partnerRaw
        ? {
            name: typeof partnerRaw.name === 'string' ? partnerRaw.name : '[페어 캐릭터 이름]',
            age: typeof partnerRaw.age === 'string' ? partnerRaw.age : '[나이]',
            personality: typeof partnerRaw.personality === 'string' ? partnerRaw.personality : '[성격]',
            role: typeof partnerRaw.role === 'string' ? partnerRaw.role : '[역할 / 키워드]',
            bio: typeof partnerRaw.bio === 'string' ? partnerRaw.bio : '[소개]',
            relationNote: typeof partnerRaw.relationNote === 'string' ? partnerRaw.relationNote : '',
            tags: Array.isArray(partnerRaw.tags) ? partnerRaw.tags.map(String) : [],
            fullBodyAssetId:
              typeof partnerRaw.fullBodyAssetId === 'string' ? partnerRaw.fullBodyAssetId : null,
            fullBodyCrop:
              partnerRaw.fullBodyCrop && typeof partnerRaw.fullBodyCrop === 'object'
                ? (partnerRaw.fullBodyCrop as { zoom: number; panX: number; panY: number })
                : { zoom: 1, panX: 0, panY: 0 },
          }
        : null,
      galleryAssetIds: Array.isArray(raw.galleryAssetIds) ? raw.galleryAssetIds.map(String) : [],
      gallery,
      quotes: Array.isArray(raw.quotes) ? raw.quotes.map(String) : [],
      linkedSeriesIds: linked,
      updatedAt: String(raw.updatedAt ?? new Date().toISOString().slice(0, 10)).slice(0, 10),
    };
  }

  // Fallback migration from older schema while stripping broken sample URLs
  const left = (raw.left && typeof raw.left === 'object' ? raw.left : {}) as Record<string, unknown>;
  const right =
    raw.right && typeof raw.right === 'object' ? (raw.right as Record<string, unknown>) : null;
  const linked = Array.isArray(raw.linkedSeriesIds)
    ? raw.linkedSeriesIds.map(String)
    : Array.isArray(raw.relatedSeriesIds)
      ? raw.relatedSeriesIds.map(String)
      : [];

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `char-${idx + 1}`,
    sortOrder: typeof raw.sortOrder === 'number' ? raw.sortOrder : idx,
    code,
    name: typeof left.name === 'string' ? left.name : String(raw.name ?? raw.title ?? '[캐릭터 이름]'),
    engName: typeof raw.subtitle === 'string' ? raw.subtitle : 'CHARACTER',
    age: '[나이]',
    personality: '[성격]',
    role: typeof left.role === 'string' ? left.role : '[역할 / 키워드]',
    bio: typeof left.bio === 'string' ? left.bio : String(raw.bio ?? '[소개]'),
    relationNote: typeof left.relationNote === 'string' ? left.relationNote : '',
    tags: Array.isArray(left.tags) ? left.tags.map(String) : [],
    accentColor: typeof raw.stripBgColor === 'string' ? raw.stripBgColor : '#2563EB',
    artworkAssetId:
      typeof raw.stripAssetId === 'string'
        ? raw.stripAssetId
        : typeof left.fullBodyAssetId === 'string'
          ? left.fullBodyAssetId
          : null,
    artworkCrop: { zoom: 1, panX: 0, panY: 0 },
    fullBodyAssetId: typeof left.fullBodyAssetId === 'string' ? left.fullBodyAssetId : null,
    fullBodyCrop: { zoom: 1, panX: 0, panY: 0 },
    pairLabel: typeof raw.title === 'string' ? raw.title : '[페어명]',
    partner: right
      ? {
          name: typeof right.name === 'string' ? right.name : '[페어 캐릭터 이름]',
          age: '[나이]',
          personality: '[성격]',
          role: typeof right.role === 'string' ? right.role : '[역할 / 키워드]',
          bio: typeof right.bio === 'string' ? right.bio : '[소개]',
          relationNote: typeof right.relationNote === 'string' ? right.relationNote : '',
          tags: Array.isArray(right.tags) ? right.tags.map(String) : [],
          fullBodyAssetId:
            typeof right.fullBodyAssetId === 'string' ? right.fullBodyAssetId : null,
          fullBodyCrop: { zoom: 1, panX: 0, panY: 0 },
        }
      : null,
    galleryAssetIds: Array.isArray(raw.galleryAssetIds) ? raw.galleryAssetIds.map(String) : [],
    gallery: Array.isArray(raw.gallery)
      ? (raw.gallery as ArchiveState['profiles'][number]['gallery'])
      : [],
    quotes: Array.isArray(raw.quotes) ? raw.quotes.map(String) : [],
    linkedSeriesIds: linked,
    updatedAt: String(raw.updatedAt ?? new Date().toISOString().slice(0, 10)).slice(0, 10),
  };
}

export function parseVolumeNumber(code: string | undefined, fallback = 1): number {
  if (!code) return fallback;
  const match = code.match(/\d+/);
  if (!match) return fallback;
  const num = Number.parseInt(match[0], 10);
  return Number.isFinite(num) && num >= 0 ? num : fallback;
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function isPrologueTurn(turn: LogTurn | undefined | null): boolean {
  if (!turn) return false;
  const label = typeof turn.label === 'string' ? turn.label.trim().toLowerCase() : '';
  const type = typeof turn.type === 'string' ? turn.type.trim().toLowerCase() : '';
  const id = typeof turn.id === 'string' ? turn.id.trim().toLowerCase() : '';
  return (
    type === 'prologue' ||
    id === 'prologue' ||
    label === 'prologue' ||
    label.startsWith('prologue') ||
    label === '프롤로그' ||
    label.startsWith('프롤로그')
  );
}

/**
 * Keeps array order intact while ensuring any prologue turn(s) appear first.
 */
export function orderTurnsWithPrologueFirst(turns: LogTurn[]): LogTurn[] {
  const prologues: LogTurn[] = [];
  const rest: LogTurn[] = [];
  for (const t of turns) {
    if (isPrologueTurn(t)) {
      prologues.push(t);
    } else {
      rest.push(t);
    }
  }
  return prologues.length > 0 ? [...prologues, ...rest] : turns;
}

/**
 * Counts characters across the entire turns[] body (all user.content and all replies[].content).
 */
export function countTurnsCharacters(turns: LogTurn[] | undefined): number {
  if (!Array.isArray(turns) || turns.length === 0) return 0;
  let total = 0;
  for (const turn of turns) {
    if (turn?.user && typeof turn.user.content === 'string') {
      total += turn.user.content.replace(/\s/g, '').length;
    }
    if (Array.isArray(turn?.replies)) {
      for (const reply of turn.replies) {
        if (reply && typeof reply.content === 'string') {
          total += reply.content.replace(/\s/g, '').length;
        }
      }
    }
  }
  return total;
}

export function extractIsoDateFromTimestamp(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  const candidate = trimmed.slice(0, 10);
  return isValidIsoDate(candidate) ? candidate : '';
}

export function normalizeSeriesLog(raw: Partial<SeriesLog>, fallbackVolume = 1): SeriesLog {
  const now = new Date().toISOString();
  const volume =
    typeof raw.volume === 'number' && Number.isFinite(raw.volume) && raw.volume >= 0
      ? Math.floor(raw.volume)
      : parseVolumeNumber(raw.chapterCode, fallbackVolume);
  const createdAt = typeof raw.createdAt === 'string' ? raw.createdAt : undefined;
  const date =
    typeof raw.date === 'string' && raw.date.trim()
      ? raw.date.trim()
      : extractIsoDateFromTimestamp(createdAt);
  const html = typeof raw.html === 'string' ? raw.html : typeof raw.content === 'string' ? raw.content : '';
  const content = typeof raw.content === 'string' ? raw.content : html;
  const tags = Array.isArray(raw.tags)
    ? raw.tags.map((t) => String(t).trim()).filter(Boolean)
    : [];
  const images = Array.isArray(raw.images)
    ? raw.images.map((img) => String(img).trim()).filter(Boolean)
    : [];
  const hasTurns = Array.isArray(raw.turns);
  const turns = hasTurns ? orderTurnsWithPrologueFirst(raw.turns as LogTurn[]) : undefined;
  const memories = Array.isArray(raw.memories) ? (raw.memories as LogMemory[]) : undefined;
  const userNote = typeof raw.userNote === 'string' ? raw.userNote : undefined;
  const cover =
    raw.cover && typeof raw.cover === 'object' ? (raw.cover as LogCoverMeta) : undefined;
  const rawSource =
    raw.rawSource && typeof raw.rawSource === 'object'
      ? (raw.rawSource as Record<string, unknown>)
      : undefined;
  const chapterCode =
    typeof raw.chapterCode === 'string' && raw.chapterCode.trim()
      ? raw.chapterCode.trim()
      : hasTurns
        ? `${turns!.length}T`
        : `VOL. ${String(volume).padStart(2, '0')}`;
  const computedWordCount = hasTurns ? countTurnsCharacters(turns) : countWordsSafe(html);

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : generateId('log'),
    volume,
    title: typeof raw.title === 'string' ? raw.title : '',
    subtitle: typeof raw.subtitle === 'string' ? raw.subtitle : undefined,
    author: typeof raw.author === 'string' ? raw.author : undefined,
    createdAt,
    date,
    content,
    tags,
    images,
    turns,
    memories,
    userNote,
    cover,
    rawSource,
    chapterCode,
    summary: typeof raw.summary === 'string' ? raw.summary : typeof raw.subtitle === 'string' ? raw.subtitle : '',
    html,
    draftHtml: typeof raw.draftHtml === 'string' ? raw.draftHtml : undefined,
    updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : now,
    wordCount: hasTurns
      ? computedWordCount
      : typeof raw.wordCount === 'number'
        ? raw.wordCount
        : computedWordCount,
  };
}

function countWordsSafe(html: string): number {
  if (!html) return 0;
  if (typeof DOMParser === 'undefined') {
    return html.replace(/<[^>]+>/g, '').replace(/\s+/g, '').length;
  }
  return countWords(html);
}

function normalizeArchiveState(parsed: Partial<ArchiveState> | null | undefined, fallback: ArchiveState): ArchiveState {
  if (!parsed || !Array.isArray(parsed.series) || !parsed.meta) {
    return fallback;
  }
  if ((parsed.version ?? 1) < 2) {
    return fallback;
  }
  const rawProfiles = Array.isArray(parsed.profiles) ? parsed.profiles : null;
  const profiles = rawProfiles
    ? rawProfiles.map((p, i) => normalizeProfileToDossier(p, i))
    : fallback.profiles;

  const series: SeriesVolume[] = parsed.series.map((s) => {
    const defaultVol = parseVolumeNumber(s.code, 1);
    return {
      ...s,
      characters: Array.isArray(s.characters) ? s.characters : [],
      pairings: Array.isArray(s.pairings) ? s.pairings : [],
      tags: Array.isArray(s.tags) ? s.tags : [],
      logs: Array.isArray(s.logs)
        ? s.logs.map((l) => normalizeSeriesLog(l, defaultVol))
        : [],
    };
  });

  const validSortModes: LogSortMode[] = ['volume-date', 'newest', 'oldest', 'title'];
  const sortMode = validSortModes.includes(parsed.meta.logSortMode as LogSortMode)
    ? (parsed.meta.logSortMode as LogSortMode)
    : 'volume-date';

  const rawView = parsed.meta.activeView as string | undefined;
  const safeView =
    rawView === 'home' || rawView === 'shelf' || rawView === 'profiles'
      ? rawView
      : 'home';

  const { miniGameMemo: _legacyMiniGameMemo, ...restMeta } =
    parsed.meta as unknown as Record<string, unknown>;
  void _legacyMiniGameMemo;

  return {
    version: parsed.version ?? fallback.version,
    meta: {
      ...fallback.meta,
      ...(restMeta as Partial<ArchiveState['meta']>),
      activeView: safeView,
      logSortMode: sortMode,
      ddays: Array.isArray(parsed.meta.ddays) ? parsed.meta.ddays : fallback.meta.ddays,
    },
    series,
    profiles,
  };
}

export async function loadArchiveStateFromIDB(
  fallback: ArchiveState
): Promise<{ state: ArchiveState; error?: string }> {
  try {
    const db = await openDB();
    const record = await new Promise<{ key: string; state: Partial<ArchiveState> } | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(STATE_STORE, 'readonly');
        const req = tx.objectStore(STATE_STORE).get(STATE_RECORD_KEY);
        req.onsuccess = () =>
          resolve(req.result as { key: string; state: Partial<ArchiveState> } | undefined);
        req.onerror = () => reject(req.error ?? new Error('저장된 데이터를 읽지 못했습니다.'));
      }
    );
    if (!record?.state) {
      return { state: fallback };
    }
    return { state: normalizeArchiveState(record.state, fallback) };
  } catch (err) {
    return {
      state: fallback,
      error:
        err instanceof Error
          ? `IndexedDB 불러오기 실패: ${err.message}`
          : 'IndexedDB에서 데이터를 불러오지 못했습니다.',
    };
  }
}

export async function saveArchiveStateToIDB(state: ArchiveState): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STATE_STORE, 'readwrite');
    tx.objectStore(STATE_STORE).put({
      key: STATE_RECORD_KEY,
      updatedAt: new Date().toISOString(),
      state,
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB 저장 트랜잭션에 실패했습니다.'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB 저장이 중단되었습니다.'));
  });
}

/**
 * Parses and validates logs JSON supporting:
 * 1) Standard single object `{ id, volume, title, date, content, tags, images }`
 * 2) Array `[ ... ]`
 * 3) Wrapper `{ "logs": [ ... ] }`
 * 4) Turn-based archive object `{ title, subtitle, author, tags, createdAt, turns: [...], memories: [...], userNote, cover: { imageUrl } }`
 */
export function parseAndValidateLogsJson(
  rawText: string,
  defaultVolume = 1
): { logs: SeriesLog[]; errors: LogImportIssue[] } {
  const errors: LogImportIssue[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    return {
      logs: [],
      errors: [
        {
          index: 0,
          field: 'JSON',
          message:
            err instanceof Error
              ? `JSON 문법 오류: ${err.message}`
              : '올바른 JSON 형식이 아닙니다.',
        },
      ],
    };
  }

  let items: unknown[];
  if (Array.isArray(parsed)) {
    items = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if ('logs' in obj && !('turns' in obj)) {
      if (!Array.isArray(obj.logs)) {
        return {
          logs: [],
          errors: [
            {
              index: 0,
              field: 'logs',
              message: '"logs" 필드는 배열([ ... ])이어야 합니다.',
            },
          ],
        };
      }
      items = obj.logs;
    } else {
      items = [parsed];
    }
  } else {
    return {
      logs: [],
      errors: [
        {
          index: 0,
          field: 'root',
          message: '단일 객체, 배열, 또는 { "logs": [...] } 형식이어야 합니다.',
        },
      ],
    };
  }

  if (items.length === 0) {
    return {
      logs: [],
      errors: [{ index: 0, field: 'logs', message: '가져올 로그 항목이 비어 있습니다.' }],
    };
  }

  const logs: SeriesLog[] = [];
  const now = new Date().toISOString();

  items.forEach((rawItem, idx) => {
    const itemNo = idx + 1;
    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) {
      errors.push({
        index: itemNo,
        message: '로그 항목은 객체({ ... })여야 합니다.',
      });
      return;
    }

    const r = rawItem as Record<string, unknown>;
    const isTurnBased = Array.isArray(r.turns);
    let itemHasError = false;

    if (r.id !== undefined && typeof r.id !== 'string' && typeof r.id !== 'number') {
      errors.push({
        index: itemNo,
        field: 'id',
        message: '문자열이어야 합니다.',
      });
      itemHasError = true;
    }

    let volume = defaultVolume;
    if (r.volume !== undefined && r.volume !== '') {
      if (typeof r.volume === 'number' && Number.isFinite(r.volume) && r.volume >= 0) {
        volume = Math.floor(r.volume);
      } else {
        errors.push({
          index: itemNo,
          field: 'volume',
          message: '0 이상의 숫자여야 합니다.',
        });
        itemHasError = true;
      }
    }

    if (r.title !== undefined && typeof r.title !== 'string') {
      errors.push({
        index: itemNo,
        field: 'title',
        message: '문자열이어야 합니다.',
      });
      itemHasError = true;
    }

    let date = '';
    if (r.date !== undefined && r.date !== null && r.date !== '') {
      if (typeof r.date !== 'string') {
        errors.push({
          index: itemNo,
          field: 'date',
          message: 'YYYY-MM-DD 형식의 문자열이어야 합니다.',
        });
        itemHasError = true;
      } else {
        const trimmed = r.date.trim();
        if (trimmed && !isValidIsoDate(trimmed)) {
          errors.push({
            index: itemNo,
            field: 'date',
            message: `잘못된 날짜 "${trimmed}" — YYYY-MM-DD 형식의 유효한 날짜여야 합니다.`,
          });
          itemHasError = true;
        } else {
          date = trimmed;
        }
      }
    } else if (r.createdAt !== undefined) {
      date = extractIsoDateFromTimestamp(r.createdAt);
    }

    if (!isTurnBased) {
      if (r.content !== undefined && typeof r.content !== 'string') {
        errors.push({
          index: itemNo,
          field: 'content',
          message: '문자열이어야 합니다.',
        });
        itemHasError = true;
      }
      if (r.html !== undefined && typeof r.html !== 'string') {
        errors.push({
          index: itemNo,
          field: 'html',
          message: '문자열이어야 합니다.',
        });
        itemHasError = true;
      }
    }

    let tags: string[] = [];
    if (r.tags !== undefined) {
      if (!Array.isArray(r.tags) || r.tags.some((t) => typeof t !== 'string')) {
        errors.push({
          index: itemNo,
          field: 'tags',
          message: '문자열 배열(["태그1", "태그2"])이어야 합니다.',
        });
        itemHasError = true;
      } else {
        tags = r.tags.map((t) => t.trim()).filter(Boolean);
      }
    }

    let images: string[] = [];
    if (r.images !== undefined) {
      if (!Array.isArray(r.images) || r.images.some((img) => typeof img !== 'string')) {
        errors.push({
          index: itemNo,
          field: 'images',
          message: '문자열 배열이어야 합니다.',
        });
        itemHasError = true;
      } else {
        images = r.images.map((img) => img.trim()).filter(Boolean);
      }
    }

    if ('turns' in r && !Array.isArray(r.turns)) {
      errors.push({
        index: itemNo,
        field: 'turns',
        message: '배열([ ... ])이어야 합니다.',
      });
      itemHasError = true;
    }

    if (isTurnBased) {
      (r.turns as unknown[]).forEach((t, tIdx) => {
        if (!t || typeof t !== 'object' || Array.isArray(t)) {
          errors.push({
            index: itemNo,
            field: `turns[${tIdx}]`,
            message: '각 턴은 객체({ ... })여야 합니다.',
          });
          itemHasError = true;
        }
      });
    }

    if (r.memories !== undefined && !Array.isArray(r.memories)) {
      errors.push({
        index: itemNo,
        field: 'memories',
        message: '배열([ ... ])이어야 합니다.',
      });
      itemHasError = true;
    }

    if (itemHasError) return;

    const rawId =
      typeof r.id === 'string'
        ? r.id.trim()
        : typeof r.id === 'number'
          ? String(r.id)
          : '';
    const title =
      typeof r.title === 'string' && r.title.trim()
        ? r.title.trim()
        : `제목 없는 로그 ${itemNo}`;

    if (isTurnBased) {
      const orderedTurns = orderTurnsWithPrologueFirst(
        (r.turns as LogTurn[]).map((t) => ({ ...t }))
      );
      const memories = Array.isArray(r.memories) ? (r.memories as LogMemory[]) : undefined;
      const userNote = typeof r.userNote === 'string' ? r.userNote : undefined;
      const cover =
        r.cover && typeof r.cover === 'object' ? (r.cover as LogCoverMeta) : undefined;
      const subtitle = typeof r.subtitle === 'string' ? r.subtitle : undefined;
      const author = typeof r.author === 'string' ? r.author : undefined;
      const createdAt = typeof r.createdAt === 'string' ? r.createdAt : undefined;
      const wordCount = countTurnsCharacters(orderedTurns);
      const chapterCode =
        typeof r.chapterCode === 'string' && r.chapterCode.trim()
          ? r.chapterCode.trim()
          : `${orderedTurns.length}T`;

      // Lossless clone of original JSON object so unknown fields survive round-trip export
      let rawSource: Record<string, unknown>;
      try {
        rawSource = JSON.parse(JSON.stringify(r)) as Record<string, unknown>;
      } catch {
        rawSource = { ...r };
      }

      logs.push({
        id: rawId || generateId('log'),
        volume,
        title,
        subtitle,
        author,
        createdAt,
        date,
        content: '',
        tags,
        images,
        turns: orderedTurns,
        memories,
        userNote,
        cover,
        rawSource,
        chapterCode,
        summary: typeof r.summary === 'string' ? r.summary : subtitle ?? '',
        html: '',
        updatedAt: typeof r.updatedAt === 'string' && r.updatedAt ? r.updatedAt : createdAt ?? now,
        wordCount,
      });
      return;
    }

    const rawBody =
      typeof r.content === 'string'
        ? r.content
        : typeof r.html === 'string'
          ? r.html
          : '';
    const cleanedHtml = typeof DOMParser !== 'undefined' ? sanitizeHtml(rawBody) : rawBody;
    const chapterCode =
      typeof r.chapterCode === 'string' && r.chapterCode.trim()
        ? r.chapterCode.trim()
        : `VOL. ${String(volume).padStart(2, '0')}`;

    logs.push({
      id: rawId || generateId('log'),
      volume,
      title,
      date,
      content: cleanedHtml,
      tags,
      images,
      chapterCode,
      summary: typeof r.summary === 'string' ? r.summary : '',
      html: cleanedHtml,
      updatedAt: typeof r.updatedAt === 'string' && r.updatedAt ? r.updatedAt : now,
      wordCount: countWordsSafe(cleanedHtml),
    });
  });

  return { logs, errors };
}

/**
 * Sorts logs according to selected mode.
 * Entries without a date are always placed at the end.
 */
export function sortLogs(
  logs: SeriesLog[],
  mode: LogSortMode,
  defaultVolume = 1
): SeriesLog[] {
  const getVol = (l: SeriesLog) =>
    typeof l.volume === 'number' && Number.isFinite(l.volume)
      ? l.volume
      : parseVolumeNumber(l.chapterCode, defaultVolume);

  const getDate = (l: SeriesLog) => (l.date ?? '').trim();

  return [...logs].sort((a, b) => {
    const dateA = getDate(a);
    const dateB = getDate(b);
    const hasDateA = dateA.length > 0;
    const hasDateB = dateB.length > 0;

    // Undated entries always go last
    if (hasDateA !== hasDateB) {
      return hasDateA ? -1 : 1;
    }

    if (mode === 'volume-date') {
      const volDiff = getVol(a) - getVol(b);
      if (volDiff !== 0) return volDiff;
      if (hasDateA && hasDateB) {
        const dDiff = dateA.localeCompare(dateB);
        if (dDiff !== 0) return dDiff;
      }
      return a.title.localeCompare(b.title, 'ko');
    }

    if (mode === 'newest') {
      if (hasDateA && hasDateB) {
        const dDiff = dateB.localeCompare(dateA);
        if (dDiff !== 0) return dDiff;
      }
      const volDiff = getVol(a) - getVol(b);
      if (volDiff !== 0) return volDiff;
      return a.title.localeCompare(b.title, 'ko');
    }

    if (mode === 'oldest') {
      if (hasDateA && hasDateB) {
        const dDiff = dateA.localeCompare(dateB);
        if (dDiff !== 0) return dDiff;
      }
      const volDiff = getVol(a) - getVol(b);
      if (volDiff !== 0) return volDiff;
      return a.title.localeCompare(b.title, 'ko');
    }

    // 'title'
    const tDiff = a.title.localeCompare(b.title, 'ko');
    if (tDiff !== 0) return tDiff;
    const volDiff = getVol(a) - getVol(b);
    if (volDiff !== 0) return volDiff;
    if (hasDateA && hasDateB) return dateA.localeCompare(dateB);
    return 0;
  });
}

export function applyImportedLogs(
  existingLogs: SeriesLog[],
  incomingLogs: SeriesLog[],
  strategy: DuplicateStrategy
): { logs: SeriesLog[]; added: number; overwritten: number; skipped: number } {
  const result = [...existingLogs];
  const existingIds = new Set(existingLogs.map((l) => l.id));
  let added = 0;
  let overwritten = 0;
  let skipped = 0;

  const ensureUniqueId = (baseId: string): string => {
    let candidate = `${baseId}-copy`;
    let counter = 2;
    while (existingIds.has(candidate)) {
      candidate = `${baseId}-copy-${counter}`;
      counter += 1;
    }
    return candidate;
  };

  for (const log of incomingLogs) {
    const dupIdx = result.findIndex((item) => item.id === log.id);
    if (dupIdx === -1) {
      result.push(log);
      existingIds.add(log.id);
      added += 1;
      continue;
    }

    if (strategy === 'skip') {
      skipped += 1;
    } else if (strategy === 'overwrite') {
      result[dupIdx] = { ...log, updatedAt: new Date().toISOString() };
      overwritten += 1;
    } else {
      const nextId = ensureUniqueId(log.id);
      result.push({ ...log, id: nextId, updatedAt: new Date().toISOString() });
      existingIds.add(nextId);
      added += 1;
    }
  }

  return { logs: result, added, overwritten, skipped };
}

export function toStandardLogPayload(log: SeriesLog, fallbackVolume = 1): Record<string, unknown> {
  // Losslessly preserve original fields for turn-based archive logs
  if (Array.isArray(log.turns) || log.rawSource) {
    const base: Record<string, unknown> = log.rawSource ? { ...log.rawSource } : {};
    base.id = log.id;
    base.title = log.title;
    if (log.subtitle !== undefined) base.subtitle = log.subtitle;
    if (log.author !== undefined) base.author = log.author;
    if (log.createdAt !== undefined) base.createdAt = log.createdAt;
    if (log.tags !== undefined) base.tags = Array.isArray(log.tags) ? log.tags : [];
    if (log.cover !== undefined) base.cover = log.cover;
    if (log.memories !== undefined) base.memories = log.memories;
    if (log.userNote !== undefined) base.userNote = log.userNote;
    if (Array.isArray(log.turns)) base.turns = log.turns;
    return base;
  }

  return {
    id: log.id,
    volume:
      typeof log.volume === 'number' && Number.isFinite(log.volume)
        ? log.volume
        : parseVolumeNumber(log.chapterCode, fallbackVolume),
    title: log.title,
    date: log.date ?? '',
    content: log.content ?? log.html ?? '',
    tags: Array.isArray(log.tags) ? log.tags : [],
    images: Array.isArray(log.images) ? log.images : [],
  };
}

export function exportSingleLogJson(log: SeriesLog, fallbackVolume = 1): void {
  const payload = toStandardLogPayload(log, fallbackVolume);
  const safeName = (log.title || log.id).replace(/[^a-zA-Z0-9가-힣_-]+/g, '_').slice(0, 48);
  triggerDownload(
    `${safeName || log.id}.json`,
    JSON.stringify(payload, null, 2),
    'application/json'
  );
}

export function exportSeriesLogsAsStandardJson(series: SeriesVolume): void {
  const defaultVol = parseVolumeNumber(series.code, 1);
  // If this series holds a single turn-based log, preserve its exact single-object root format on export
  if (series.logs.length === 1 && (Array.isArray(series.logs[0].turns) || series.logs[0].rawSource)) {
    exportSingleLogJson(series.logs[0], defaultVol);
    return;
  }
  const payload = {
    logs: series.logs.map((l) => toStandardLogPayload(l, defaultVol)),
  };
  triggerDownload(
    `${series.code.toLowerCase().replace(/\s+/g, '-')}-logs-${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify(payload, null, 2),
    'application/json'
  );
}

/**
 * HTML sanitizer allowing safe editorial markup and inline asset figures
 * while stripping scripts, iframes, event handlers, and javascript: URIs.
 */
const ALLOWED_TAGS = new Set([
  'P',
  'BR',
  'HR',
  'H1',
  'H2',
  'H3',
  'H4',
  'STRONG',
  'B',
  'EM',
  'I',
  'U',
  'S',
  'DEL',
  'MARK',
  'SMALL',
  'SUP',
  'SUB',
  'BLOCKQUOTE',
  'UL',
  'OL',
  'LI',
  'A',
  'FIGURE',
  'FIGCAPTION',
  'IMG',
  'SPAN',
  'DIV',
  'PRE',
  'CODE',
  'TABLE',
  'THEAD',
  'TBODY',
  'TR',
  'TH',
  'TD',
]);

const ALLOWED_ATTRS = new Set([
  'href',
  'title',
  'src',
  'alt',
  'style',
  'class',
  'data-inline-asset',
  'data-width',
  'target',
  'rel',
]);

export function sanitizeHtml(dirty: string): string {
  if (!dirty) return '';
  const parser = new DOMParser();
  const doc = parser.parseFromString(dirty, 'text/html');

  const cleanNode = (node: Node) => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.COMMENT_NODE) {
        child.remove();
        continue;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) continue;

      const el = child as HTMLElement;
      const tag = el.tagName.toUpperCase();
      if (!ALLOWED_TAGS.has(tag)) {
        if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'FORM'].includes(tag)) {
          el.remove();
          continue;
        }
        // Unwrap disallowed structural tags cleanly
        const frag = document.createDocumentFragment();
        while (el.firstChild) frag.appendChild(el.firstChild);
        el.replaceWith(frag);
        continue;
      }

      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        const val = attr.value.trim();
        if (!ALLOWED_ATTRS.has(name) || name.startsWith('on')) {
          el.removeAttribute(attr.name);
          continue;
        }
        if (name === 'href' || name === 'src') {
          const lower = val.toLowerCase();
          const isSafe =
            lower.startsWith('https://') ||
            lower.startsWith('http://') ||
            lower.startsWith('blob:') ||
            lower.startsWith('data:image/') ||
            lower.startsWith('/') ||
            lower.startsWith('#') ||
            val === '';
          if (!isSafe) {
            el.removeAttribute(attr.name);
          }
        }
        if (name === 'style') {
          // Strip dangerous CSS expressions/urls
          if (/expression\s*\(|javascript:|url\s*\(/i.test(val)) {
            el.removeAttribute(attr.name);
          }
        }
      }

      if (tag === 'A') {
        el.setAttribute('rel', 'noopener noreferrer');
      }

      cleanNode(el);
    }
  };

  cleanNode(doc.body);
  return doc.body.innerHTML;
}

export function stripHtmlToText(html: string): string {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim();
}

export function countWords(html: string): number {
  const text = stripHtmlToText(html);
  if (!text) return 0;
  return text.replace(/\s/g, '').length;
}

export function extractAssetIdsFromFileOrEvent(data: DataTransfer | null): File[] {
  if (!data) return [];
  const files: File[] = [];
  if (data.files && data.files.length > 0) {
    for (const f of Array.from(data.files)) {
      if (f.type.startsWith('image/')) files.push(f);
    }
  } else if (data.items) {
    for (const item of Array.from(data.items)) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) files.push(f);
      }
    }
  }
  return files;
}

export function triggerDownload(filename: string, content: string, mimeType = 'application/json') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportFullArchiveBundle(state: ArchiveState): Promise<void> {
  const assets = await storageAdapter.exportAllAssetsAsBase64();
  const payload = {
    format: 'folio-archive-bundle',
    exportedAt: new Date().toISOString(),
    state,
    assets,
  };
  const stamp = new Date().toISOString().slice(0, 10);
  triggerDownload(`folio-archive-backup-${stamp}.json`, JSON.stringify(payload, null, 2));
}

export async function importFullArchiveBundle(
  file: File,
  fallback?: ArchiveState
): Promise<{ state: ArchiveState; assetCount: number }> {
  const text = await file.text();
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error('백업 JSON 문법을 해석할 수 없습니다.');
  }

  if (parsed?.format === 'folio-archive-bundle' && parsed.state && typeof parsed.state === 'object') {
    const rawAssets = parsed.assets && typeof parsed.assets === 'object'
      ? (parsed.assets as Record<string, { mimeType: string; name: string; dataUrl: string }>)
      : {};
    await storageAdapter.importAssetsFromBase64(rawAssets);
    const restored = fallback
      ? normalizeArchiveState(parsed.state as Partial<ArchiveState>, fallback)
      : (parsed.state as ArchiveState);
    await saveArchiveStateToIDB(restored);
    return {
      state: restored,
      assetCount: Object.keys(rawAssets).length,
    };
  }
  if (parsed?.series && parsed?.meta) {
    const restored = fallback
      ? normalizeArchiveState(parsed as Partial<ArchiveState>, fallback)
      : (parsed as unknown as ArchiveState);
    await saveArchiveStateToIDB(restored);
    return { state: restored, assetCount: 0 };
  }
  throw new Error('올바른 Bianco 백업 JSON 파일이 아닙니다.');
}

export function exportSeriesAsHtml(series: SeriesVolume): void {
  const sections = series.logs
    .map(
      (log) => `
      <article style="margin:3rem 0;padding-top:2rem;border-top:1px solid rgba(154,186,236,0.3);">
        <p style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#7E96BA;">${log.chapterCode} · ${log.updatedAt.slice(0, 10)}</p>
        <h2 style="font-family:Georgia,serif;font-size:26px;margin:0.4rem 0 1.2rem;color:#EDF3FF;">${log.title}</h2>
        <div style="font-family:Georgia,serif;line-height:1.85;color:#DCE7F7;">${sanitizeHtml(log.html)}</div>
      </article>`
    )
    .join('\n');

  const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<title>${series.title} — ${series.author}</title>
</head>
<body style="background:#060910;color:#DCE7F7;max-width:740px;margin:0 auto;padding:4rem 1.5rem;">
  <header style="margin-bottom:3rem;">
    <p style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#3B72FF;">${series.code} · ${series.year}</p>
    <h1 style="font-family:Georgia,serif;font-size:40px;margin:0.5rem 0;color:#EDF3FF;">${series.title}</h1>
    <p style="color:#7E96BA;">${series.subtitle} — ${series.author}</p>
    <p style="font-size:14px;color:#9ABAE8;">인물: ${series.characters.join(', ')} · 페어링: ${series.pairings.join(', ')}</p>
  </header>
  ${sections}
</body>
</html>`;

  triggerDownload(`${series.code.toLowerCase().replace(/\s+/g, '-')}-${series.id}.html`, html, 'text/html;charset=utf-8');
}

export function exportSeriesAsJson(series: SeriesVolume): void {
  triggerDownload(
    `${series.code.toLowerCase().replace(/\s+/g, '-')}-${series.id}.json`,
    JSON.stringify({ format: 'folio-series', series }, null, 2),
    'application/json'
  );
}
