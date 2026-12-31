import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  ArchiveState,
  LogTurn,
  SeriesLog,
  SeriesVolume,
} from '../types';
import { BlueprintPairItem } from '../data/pairs';
import { PairArchiveItem } from '../pairArchive/types';
import { LetterIntroProfile } from '../components/LetterIntroModal';
import { db, handleFirestoreError, OperationType } from './config';
import {
  externalizeDataUrlsInValue,
  sanitizeFirestoreId,
  uploadDataUrlToFsMedia,
} from './mediaStore';
import { loadArchiveStateFromIDB, storageAdapter } from '../modules/storage';
import { INITIAL_ARCHIVE_STATE } from '../modules/seedData';

const TEXT_CHUNK_SIZE = 340_000;
const BLUEPRINT_LS_KEY = 'bianco_blueprint_pair_archive_v1';
const PAIR_ARCHIVE_LS_KEY = 'bianco_analog_pair_archive_v1';
const LETTER_LS_KEY = 'bianco_letter_intro_v1';

// Inflight request deduplication maps
const inflightRequests = new Map<string, Promise<unknown>>();
const logDetailCache = new Map<string, SeriesLog>();

function dedupe<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const existing = inflightRequests.get(key) as Promise<T> | undefined;
  if (existing) return existing;
  const promise = fn().finally(() => {
    inflightRequests.delete(key);
  });
  inflightRequests.set(key, promise);
  return promise;
}

/** Recursively removes `undefined` fields from plain objects/arrays without corrupting Firestore FieldValue/Timestamp/Date instances. */
function stripUndefined<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item === undefined ? null : item)) as unknown as T;
  }
  if (typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      return value;
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      out[k] = stripUndefined(v);
    }
    return out as T;
  }
  return value;
}

function splitTextChunks(text: string, size = TEXT_CHUNK_SIZE): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < text.length; i += size) {
    chunks.push(text.slice(i, i + size));
  }
  return chunks;
}

function capString(val: unknown, maxLen: number): string {
  return typeof val === 'string' ? val.slice(0, maxLen) : '';
}

function capOptionalString(val: unknown, maxLen: number): string | null {
  return typeof val === 'string' ? val.slice(0, maxLen) : null;
}

function parseSiteMetaDoc(data: Record<string, unknown>): Partial<ArchiveState['meta']> {
  return {
    siteTitle: typeof data.siteTitle === 'string' ? data.siteTitle : undefined,
    activeView:
      data.activeView === 'home' || data.activeView === 'profiles' || data.activeView === 'shelf'
        ? data.activeView
        : undefined,
    activeSeriesIndex:
      typeof data.activeSeriesIndex === 'number' ? data.activeSeriesIndex : undefined,
    logSortMode:
      data.logSortMode === 'volume-date' ||
      data.logSortMode === 'newest' ||
      data.logSortMode === 'oldest' ||
      data.logSortMode === 'title'
        ? data.logSortMode
        : undefined,
    wallpaperScrim:
      typeof data.wallpaperScrim === 'number' ? data.wallpaperScrim : undefined,
    wallpaper:
      data.wallpaper && typeof data.wallpaper === 'object'
        ? (data.wallpaper as ArchiveState['meta']['wallpaper'])
        : undefined,
    ddays: Array.isArray(data.ddays) ? (data.ddays as ArchiveState['meta']['ddays']) : undefined,
  };
}

function parseLetterIntroDoc(raw: Record<string, unknown>): LetterIntroProfile {
  return {
    envelopeTag: String(raw.envelopeTag ?? ''),
    envelopeQuote: String(raw.envelopeQuote ?? ''),
    ribbonText: String(raw.ribbonText ?? ''),
    headerLine: String(raw.headerLine ?? ''),
    dateLine: String(raw.dateLine ?? ''),
    nickname: String(raw.nickname ?? 'Bianco'),
    bio: String(raw.bio ?? ''),
    contactLabel: String(raw.contactLabel ?? ''),
    contactUrl: String(raw.contactUrl ?? ''),
    keywords: String(raw.keywords ?? ''),
    stampImage: String(raw.stampImage ?? ''),
  };
}

function parseLogHeader(logId: string, meta: Record<string, unknown>): SeriesLog {
  const contentChunkCount =
    typeof meta.contentChunkCount === 'number' ? meta.contentChunkCount : 0;
  const htmlChunkCount = typeof meta.htmlChunkCount === 'number' ? meta.htmlChunkCount : 0;
  const isTurnBased = meta.isTurnBased === true;
  const content = typeof meta.content === 'string' ? meta.content : '';
  const html = typeof meta.html === 'string' ? meta.html : '';

  return {
    id: String(meta.id ?? logId),
    volume: typeof meta.volume === 'number' ? meta.volume : 1,
    title: String(meta.title ?? ''),
    subtitle: typeof meta.subtitle === 'string' ? meta.subtitle : undefined,
    author: typeof meta.author === 'string' ? meta.author : undefined,
    createdAt: typeof meta.createdAt === 'string' ? meta.createdAt : undefined,
    date: String(meta.date ?? ''),
    chapterCode: String(meta.chapterCode ?? ''),
    summary: String(meta.summary ?? ''),
    tags: Array.isArray(meta.tags) ? meta.tags.map(String) : [],
    images: Array.isArray(meta.images) ? meta.images.map(String) : [],
    memories: Array.isArray(meta.memories) ? (meta.memories as SeriesLog['memories']) : undefined,
    userNote: typeof meta.userNote === 'string' ? meta.userNote : undefined,
    cover:
      meta.cover && typeof meta.cover === 'object'
        ? (meta.cover as SeriesLog['cover'])
        : undefined,
    wordCount: typeof meta.wordCount === 'number' ? meta.wordCount : 0,
    content,
    html,
    // Keep empty array marker for turn-based logs until detail is fetched on demand
    turns: isTurnBased ? [] : undefined,
    updatedAt:
      meta.updatedAt && typeof meta.updatedAt === 'string'
        ? meta.updatedAt
        : new Date().toISOString(),
    // Internal metadata hints for lazy hydration (stripped on Firestore write)
    ...(contentChunkCount > 0 || htmlChunkCount > 0 || isTurnBased
      ? { _needsDetailFetch: true as const }
      : {}),
  } as SeriesLog;
}

export function logNeedsDetailFetch(log?: SeriesLog | null): boolean {
  if (!log) return false;
  return Boolean((log as SeriesLog & { _needsDetailFetch?: boolean })._needsDetailFetch);
}

// ============================================================
// SITE META (/site/meta)
// ============================================================

export async function fetchSiteMetaFromFirestore(): Promise<Partial<ArchiveState['meta']> | null> {
  return dedupe('site/meta', async () => {
    try {
      const snap = await getDoc(doc(db, 'site', 'meta'));
      if (!snap.exists()) return null;
      return parseSiteMetaDoc(snap.data() as Record<string, unknown>);
    } catch (error) {
      console.error('fetchSiteMetaFromFirestore error:', error);
      return null;
    }
  });
}

export function subscribeSiteMeta(
  onData: (meta: Partial<ArchiveState['meta']> | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'site', 'meta'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(parseSiteMetaDoc(snap.data() as Record<string, unknown>));
    },
    (error) => {
      console.error('subscribeSiteMeta error:', error);
      onError?.(error);
    }
  );
}

export async function saveSiteMetaToFirestore(meta: ArchiveState['meta']): Promise<void> {
  const payload = {
    siteTitle: capString(meta.siteTitle || 'Bianco', 120),
    activeView: meta.activeView ?? 'home',
    activeSeriesIndex:
      typeof meta.activeSeriesIndex === 'number' ? meta.activeSeriesIndex : 0,
    logSortMode: meta.logSortMode ?? 'volume-date',
    wallpaperScrim: typeof meta.wallpaperScrim === 'number' ? meta.wallpaperScrim : 0.45,
    wallpaper: meta.wallpaper ? stripUndefined(meta.wallpaper) : null,
    ddays: Array.isArray(meta.ddays) ? stripUndefined(meta.ddays.slice(0, 100)) : [],
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'site', 'meta'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'site/meta');
  }
}

// ============================================================
// LETTER INTRO (/site/letterIntro) — keeps fsmedia:{id} refs intact for lazy loading
// ============================================================

export async function fetchLetterIntroFromFirestore(): Promise<LetterIntroProfile | null> {
  return dedupe('site/letterIntro', async () => {
    try {
      const snap = await getDoc(doc(db, 'site', 'letterIntro'));
      if (!snap.exists()) return null;
      return parseLetterIntroDoc(snap.data() as Record<string, unknown>);
    } catch (error) {
      console.error('fetchLetterIntroFromFirestore error:', error);
      return null;
    }
  });
}

export function subscribeLetterIntro(
  onData: (profile: LetterIntroProfile | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'site', 'letterIntro'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(parseLetterIntroDoc(snap.data() as Record<string, unknown>));
    },
    (error) => {
      console.error('subscribeLetterIntro error:', error);
      onError?.(error);
    }
  );
}

export async function saveLetterIntroToFirestore(profile: LetterIntroProfile): Promise<LetterIntroProfile> {
  const safeStamp = profile.stampImage
    ? await externalizeDataUrlsInValue(profile.stampImage)
    : '';
  const payload = {
    envelopeTag: capString(profile.envelopeTag, 200),
    envelopeQuote: capString(profile.envelopeQuote, 200),
    ribbonText: capString(profile.ribbonText, 100),
    headerLine: capString(profile.headerLine, 200),
    dateLine: capString(profile.dateLine, 100),
    nickname: capString(profile.nickname || 'Bianco', 120),
    bio: capString(profile.bio, 5000),
    contactLabel: capString(profile.contactLabel, 200),
    contactUrl: capString(profile.contactUrl, 500),
    keywords: capString(profile.keywords, 500),
    stampImage: capString(safeStamp, 500),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'site', 'letterIntro'), payload);
    return { ...profile, stampImage: safeStamp };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'site/letterIntro');
  }
}

// ============================================================
// MAIN BLUEPRINT PAIRS (/blueprintPairs/{pairId}) — keeps fsmedia refs intact
// ============================================================

export async function fetchBlueprintPairsFromFirestore(): Promise<BlueprintPairItem[] | null> {
  return dedupe('blueprintPairs', async () => {
    try {
      const q = query(collection(db, 'blueprintPairs'), orderBy('order', 'asc'), limit(20));
      const snap = await getDocs(q);
      if (snap.empty) return null;
      return snap.docs.map((d) => {
        const { order: _order, ...rest } = d.data() as BlueprintPairItem & { order?: number };
        void _order;
        return rest as BlueprintPairItem;
      });
    } catch (error) {
      console.error('fetchBlueprintPairsFromFirestore error:', error);
      return null;
    }
  });
}

export function subscribeBlueprintPairs(
  onData: (items: BlueprintPairItem[] | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'blueprintPairs'), orderBy('order', 'asc'), limit(20));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onData(null);
        return;
      }
      const items = snap.docs.map((d) => {
        const { order: _order, ...rest } = d.data() as BlueprintPairItem & { order?: number };
        void _order;
        return rest as BlueprintPairItem;
      });
      onData(items);
    },
    (error) => {
      console.error('subscribeBlueprintPairs error:', error);
      onError?.(error);
    }
  );
}

export async function saveBlueprintPairToFirestore(
  pair: BlueprintPairItem,
  order: number
): Promise<BlueprintPairItem> {
  const safeId = sanitizeFirestoreId(pair.id, 'bp_pair');
  const externalized = await externalizeDataUrlsInValue(stripUndefined(pair));
  const payload = {
    id: safeId,
    order,
    code: capString(externalized.code, 100),
    edition: capString(externalized.edition, 200),
    title: capString(externalized.title || 'Bianco', 200),
    subtitle: capString(externalized.subtitle, 300),
    dateLabel: capString(externalized.dateLabel, 100),
    inkColor: capString(externalized.inkColor, 32),
    stampColor: capString(externalized.stampColor, 32),
    stampText: capString(externalized.stampText, 120),
    objects: Array.isArray(externalized.objects) ? externalized.objects.slice(0, 100) : [],
    characterA: externalized.characterA ?? {},
    characterB: externalized.characterB ?? {},
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'blueprintPairs', safeId), payload);
    return externalized as BlueprintPairItem;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `blueprintPairs/${safeId}`);
  }
}

export async function deleteBlueprintPairFromFirestore(id: string): Promise<void> {
  const safeId = sanitizeFirestoreId(id, 'bp_pair');
  try {
    await deleteDoc(doc(db, 'blueprintPairs', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `blueprintPairs/${safeId}`);
  }
}

// ============================================================
// PAIR ARCHIVE (/pairArchive/{pairId}) — keeps fsmedia refs intact
// ============================================================

export async function fetchPairArchiveFromFirestore(): Promise<PairArchiveItem[] | null> {
  return dedupe('pairArchive', async () => {
    try {
      const q = query(collection(db, 'pairArchive'), orderBy('order', 'asc'), limit(100));
      const snap = await getDocs(q);
      if (snap.empty) return null;
      return snap.docs.map((d) => {
        const { order: _order, ...rest } = d.data() as PairArchiveItem & { order?: number };
        void _order;
        return rest as PairArchiveItem;
      });
    } catch (error) {
      console.error('fetchPairArchiveFromFirestore error:', error);
      return null;
    }
  });
}

export function subscribePairArchive(
  onData: (items: PairArchiveItem[] | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'pairArchive'), orderBy('order', 'asc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onData(null);
        return;
      }
      const items = snap.docs.map((d) => {
        const { order: _order, ...rest } = d.data() as PairArchiveItem & { order?: number };
        void _order;
        return rest as PairArchiveItem;
      });
      onData(items);
    },
    (error) => {
      console.error('subscribePairArchive error:', error);
      onError?.(error);
    }
  );
}

export async function savePairArchiveItemToFirestore(
  pair: PairArchiveItem,
  order: number
): Promise<PairArchiveItem> {
  const safeId = sanitizeFirestoreId(pair.id, 'pair');
  const externalized = await externalizeDataUrlsInValue(stripUndefined(pair));
  const payload = {
    id: safeId,
    order,
    code: capString(externalized.code, 100),
    yearLabel: capString(externalized.yearLabel, 100),
    title: capString(externalized.title || 'Untitled', 200),
    subtitle: capString(externalized.subtitle, 300),
    stampText: capString(externalized.stampText, 120),
    dateLabel: capString(externalized.dateLabel, 100),
    archiveNote: capString(externalized.archiveNote, 5000),
    theme: externalized.theme ?? {},
    objects: externalized.objects ?? {},
    characterA: externalized.characterA ?? {},
    characterB: externalized.characterB ?? {},
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'pairArchive', safeId), payload);
    return externalized as PairArchiveItem;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `pairArchive/${safeId}`);
  }
}

export async function deletePairArchiveItemFromFirestore(id: string): Promise<void> {
  const safeId = sanitizeFirestoreId(id, 'pair');
  try {
    await deleteDoc(doc(db, 'pairArchive', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `pairArchive/${safeId}`);
  }
}

// ============================================================
// LOG ARCHIVE (/series/{seriesId}/logs/{logId}/turns|contentChunks|htmlChunks)
// ============================================================

/**
 * Fetches heavy subcollection data (`contentChunks`, `htmlChunks`, `turns`) for a SINGLE log
 * on demand when the user opens that log. Cached in memory & backed by Firestore IndexedDB cache.
 */
export async function fetchLogDetailFromFirestore(
  seriesIdRaw: string,
  logIdRaw: string,
  forceRefresh = false
): Promise<SeriesLog | null> {
  const seriesId = sanitizeFirestoreId(seriesIdRaw, 'ser');
  const logId = sanitizeFirestoreId(logIdRaw, 'log');
  const cacheKey = `${seriesId}/${logId}`;

  if (!forceRefresh && logDetailCache.has(cacheKey)) {
    return logDetailCache.get(cacheKey)!;
  }

  return dedupe(`logDetail:${cacheKey}`, async () => {
    try {
      const logSnap = await getDoc(doc(db, 'series', seriesId, 'logs', logId));
      if (!logSnap.exists()) return null;
      const meta = logSnap.data() as Record<string, unknown>;
      const base = parseLogHeader(logId, meta);

      const contentChunkCount =
        typeof meta.contentChunkCount === 'number' ? meta.contentChunkCount : 0;
      const htmlChunkCount = typeof meta.htmlChunkCount === 'number' ? meta.htmlChunkCount : 0;
      const isTurnBased = meta.isTurnBased === true;

      const [contentSnap, htmlSnap, turnsSnap] = await Promise.all([
        contentChunkCount > 0
          ? getDocs(collection(db, 'series', seriesId, 'logs', logId, 'contentChunks'))
          : Promise.resolve(null),
        htmlChunkCount > 0
          ? getDocs(collection(db, 'series', seriesId, 'logs', logId, 'htmlChunks'))
          : Promise.resolve(null),
        isTurnBased
          ? getDocs(collection(db, 'series', seriesId, 'logs', logId, 'turns'))
          : Promise.resolve(null),
      ]);

      let content = base.content;
      if (contentSnap) {
        content = contentSnap.docs
          .map((d) => d.data() as { index?: number; data?: string })
          .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
          .map((c) => c.data ?? '')
          .join('');
      }

      let html = base.html;
      if (htmlSnap) {
        html = htmlSnap.docs
          .map((d) => d.data() as { index?: number; data?: string })
          .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
          .map((c) => c.data ?? '')
          .join('');
      }

      let turns: LogTurn[] | undefined = base.turns;
      if (turnsSnap) {
        turns = turnsSnap.docs
          .map((d) => d.data() as { index?: number; turn?: LogTurn })
          .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
          .map((entry) => entry.turn!)
          .filter(Boolean);
      }

      const hydrated: SeriesLog = {
        ...base,
        content,
        html,
        turns,
      };
      delete (hydrated as SeriesLog & { _needsDetailFetch?: boolean })._needsDetailFetch;
      logDetailCache.set(cacheKey, hydrated);
      return hydrated;
    } catch (error) {
      console.error('fetchLogDetailFromFirestore error:', seriesId, logId, error);
      return null;
    }
  });
}

function buildSeriesFromDoc(
  seriesId: string,
  sData: Record<string, unknown>,
  logs: SeriesLog[]
): SeriesVolume {
  return {
    id: String(sData.id ?? seriesId),
    code: String(sData.code ?? 'VOL. 01'),
    title: String(sData.title ?? ''),
    subtitle: String(sData.subtitle ?? ''),
    author: String(sData.author ?? ''),
    year: String(sData.year ?? ''),
    spineColor: String(sData.spineColor ?? '#0B1222'),
    spineInk: String(sData.spineInk ?? '#DCE7F7'),
    accentColor: String(sData.accentColor ?? '#3B72FF'),
    characters: Array.isArray(sData.characters) ? sData.characters.map(String) : [],
    pairings: Array.isArray(sData.pairings) ? sData.pairings.map(String) : [],
    tags: Array.isArray(sData.tags) ? sData.tags.map(String) : [],
    synopsis: String(sData.synopsis ?? ''),
    cover:
      sData.cover && typeof sData.cover === 'object'
        ? (sData.cover as SeriesVolume['cover'])
        : { alt: String(sData.title ?? '') },
    logs,
    updatedAt:
      typeof sData.updatedAt === 'string' ? sData.updatedAt : new Date().toISOString(),
  };
}

/**
 * Loads series metadata + log headers in PARALLEL (eliminating sequential N+1 waterfalls).
 * Heavy subcollections (chunks/turns) load lazily via fetchLogDetailFromFirestore when opened.
 */
export async function fetchAllSeriesFromFirestore(): Promise<SeriesVolume[] | null> {
  return dedupe('series/all', async () => {
    try {
      const seriesQuery = query(collection(db, 'series'), orderBy('order', 'asc'), limit(100));
      const seriesSnap = await getDocs(seriesQuery);
      if (seriesSnap.empty) return null;

      const results = await Promise.all(
        seriesSnap.docs.map(async (sDoc) => {
          const sData = sDoc.data() as Record<string, unknown>;
          const seriesId = sDoc.id;
          const logsQuery = query(
            collection(db, 'series', seriesId, 'logs'),
            orderBy('order', 'asc'),
            limit(200)
          );
          const logsSnap = await getDocs(logsQuery);
          const logs = logsSnap.docs.map((lDoc) =>
            parseLogHeader(lDoc.id, lDoc.data() as Record<string, unknown>)
          );
          return buildSeriesFromDoc(seriesId, sData, logs);
        })
      );

      return results;
    } catch (error) {
      console.error('fetchAllSeriesFromFirestore error:', error);
      return null;
    }
  });
}

/**
 * Real-time subscription to series list + parallel log headers (served instantly from Firestore local cache).
 */
export function subscribeSeriesHeaders(
  onData: (series: SeriesVolume[] | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const seriesQuery = query(collection(db, 'series'), orderBy('order', 'asc'), limit(100));
  const logsCache = new Map<string, SeriesLog[]>();
  const logUnsubs = new Map<string, Unsubscribe>();
  let latestSeriesDocs: Array<{ id: string; data: Record<string, unknown> }> = [];
  let closed = false;

  const emit = () => {
    if (closed) return;
    if (latestSeriesDocs.length === 0) {
      onData(null);
      return;
    }
    const merged = latestSeriesDocs.map(({ id, data }) =>
      buildSeriesFromDoc(id, data, logsCache.get(id) ?? [])
    );
    onData(merged);
  };

  const unsubSeries = onSnapshot(
    seriesQuery,
    (seriesSnap) => {
      if (closed) return;
      latestSeriesDocs = seriesSnap.docs.map((d) => ({
        id: d.id,
        data: d.data() as Record<string, unknown>,
      }));
      const activeIds = new Set(latestSeriesDocs.map((d) => d.id));

      // Unsubscribe deleted series log listeners
      for (const [sid, unsub] of logUnsubs.entries()) {
        if (!activeIds.has(sid)) {
          unsub();
          logUnsubs.delete(sid);
          logsCache.delete(sid);
        }
      }

      // Attach listeners for new series (served from local IndexedDB cache immediately)
      for (const { id: sid } of latestSeriesDocs) {
        if (logUnsubs.has(sid)) continue;
        const logsQuery = query(
          collection(db, 'series', sid, 'logs'),
          orderBy('order', 'asc'),
          limit(200)
        );
        const unsubLogs = onSnapshot(
          logsQuery,
          (logsSnap) => {
            if (closed) return;
            const parsed = logsSnap.docs.map((lDoc) => {
              const cacheKey = `${sid}/${lDoc.id}`;
              const header = parseLogHeader(lDoc.id, lDoc.data() as Record<string, unknown>);
              // Keep already-hydrated detail in memory if timestamps haven't invalidated it
              const cachedDetail = logDetailCache.get(cacheKey);
              if (cachedDetail && logNeedsDetailFetch(header)) {
                return {
                  ...header,
                  content: cachedDetail.content,
                  html: cachedDetail.html,
                  turns: cachedDetail.turns,
                };
              }
              return header;
            });
            logsCache.set(sid, parsed);
            emit();
          },
          (err) => {
            console.error('subscribeSeriesHeaders logs error:', sid, err);
            onError?.(err);
          }
        );
        logUnsubs.set(sid, unsubLogs);
      }

      emit();
    },
    (error) => {
      console.error('subscribeSeriesHeaders error:', error);
      onError?.(error);
    }
  );

  return () => {
    closed = true;
    unsubSeries();
    for (const unsub of logUnsubs.values()) unsub();
    logUnsubs.clear();
  };
}

export async function saveLogToFirestore(
  seriesIdRaw: string,
  log: SeriesLog,
  order: number
): Promise<void> {
  const seriesId = sanitizeFirestoreId(seriesIdRaw, 'ser');
  const logId = sanitizeFirestoreId(log.id, 'log');

  // Guard: never overwrite full server log chunks/turns if log detail wasn't loaded yet
  if (logNeedsDetailFetch(log)) {
    const metadataOnlyPayload = {
      title: capString(log.title, 400),
      subtitle: capOptionalString(log.subtitle, 500),
      author: capOptionalString(log.author, 200),
      date: capString(log.date, 40),
      chapterCode: capString(log.chapterCode, 100),
      summary: capString(log.summary, 2000),
      tags: Array.isArray(log.tags) ? log.tags.slice(0, 200).map(String) : [],
      images: Array.isArray(log.images) ? log.images.slice(0, 200).map(String) : [],
      memories: Array.isArray(log.memories)
        ? stripUndefined(log.memories.slice(0, 300))
        : [],
      userNote: capOptionalString(log.userNote, 30000),
      order,
      volume: typeof log.volume === 'number' ? log.volume : 1,
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'series', seriesId, 'logs', logId), metadataOnlyPayload, { merge: true });
      return;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `series/${seriesId}/logs/${logId}`);
    }
  }

  try {
    const rawContent = typeof log.content === 'string' ? log.content : '';
    const rawHtml = typeof log.html === 'string' ? log.html : '';

    const contentChunks =
      rawContent.length > TEXT_CHUNK_SIZE ? splitTextChunks(rawContent) : [];
    const htmlChunks = rawHtml.length > TEXT_CHUNK_SIZE ? splitTextChunks(rawHtml) : [];

    // Write contentChunks if needed
    for (let i = 0; i < contentChunks.length; i += 8) {
      const batch = writeBatch(db);
      contentChunks.slice(i, i + 8).forEach((data, off) => {
        const idx = i + off;
        batch.set(doc(db, 'series', seriesId, 'logs', logId, 'contentChunks', String(idx)), {
          index: idx,
          data,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }

    // Write htmlChunks if needed
    for (let i = 0; i < htmlChunks.length; i += 8) {
      const batch = writeBatch(db);
      htmlChunks.slice(i, i + 8).forEach((data, off) => {
        const idx = i + off;
        batch.set(doc(db, 'series', seriesId, 'logs', logId, 'htmlChunks', String(idx)), {
          index: idx,
          data,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }

    // Write turns as native map subcollection docs (no JSON.stringify, no 1MB ceiling)
    const isTurnBased = Array.isArray(log.turns) && log.turns.length > 0;
    const turnsList = isTurnBased ? log.turns! : [];
    for (let i = 0; i < turnsList.length; i += 10) {
      const batch = writeBatch(db);
      const slice = turnsList.slice(i, i + 10);
      for (let off = 0; off < slice.length; off++) {
        const idx = i + off;
        const cleanTurn = stripUndefined(
          await externalizeDataUrlsInValue(slice[off])
        ) as Record<string, unknown>;
        batch.set(doc(db, 'series', seriesId, 'logs', logId, 'turns', String(idx)), {
          index: idx,
          turn: cleanTurn,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    // Remove extra trailing turns only if cached detail had more turns before
    const cacheKey = `${seriesId}/${logId}`;
    const prevCached = logDetailCache.get(cacheKey);
    if (isTurnBased && prevCached?.turns && prevCached.turns.length > turnsList.length) {
      const batch = writeBatch(db);
      for (let idx = turnsList.length; idx < prevCached.turns.length; idx++) {
        batch.delete(doc(db, 'series', seriesId, 'logs', logId, 'turns', String(idx)));
      }
      await batch.commit();
    }

    const externalCover = log.cover
      ? await externalizeDataUrlsInValue(stripUndefined(log.cover))
      : null;

    const payload = {
      id: logId,
      seriesId,
      order,
      volume: typeof log.volume === 'number' ? log.volume : 1,
      title: capString(log.title, 400),
      subtitle: capOptionalString(log.subtitle, 500),
      author: capOptionalString(log.author, 200),
      createdAt: capOptionalString(log.createdAt, 100),
      date: capString(log.date, 40),
      chapterCode: capString(log.chapterCode, 100),
      summary: capString(log.summary, 2000),
      tags: Array.isArray(log.tags) ? log.tags.slice(0, 200).map(String) : [],
      images: Array.isArray(log.images) ? log.images.slice(0, 200).map(String) : [],
      memories: Array.isArray(log.memories)
        ? stripUndefined(log.memories.slice(0, 300))
        : [],
      userNote: capOptionalString(log.userNote, 30000),
      cover: externalCover,
      wordCount: typeof log.wordCount === 'number' ? log.wordCount : 0,
      isTurnBased,
      turnCount: turnsList.length,
      contentChunkCount: contentChunks.length,
      htmlChunkCount: htmlChunks.length,
      content: contentChunks.length > 0 ? '' : rawContent,
      html: htmlChunks.length > 0 ? '' : rawHtml,
      updatedAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'series', seriesId, 'logs', logId), payload);
    logDetailCache.set(cacheKey, { ...log, id: logId, cover: externalCover ?? undefined });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `series/${seriesId}/logs/${logId}`);
  }
}

export async function saveSeriesToFirestore(
  series: SeriesVolume,
  order: number,
  options?: {
    includeLogs?: boolean;
    dirtyLogIds?: string[];
    deletedLogIds?: string[];
  }
): Promise<void> {
  const seriesId = sanitizeFirestoreId(series.id, 'ser');
  const includeLogs = options?.includeLogs !== false;
  const dirtyLogIds = options?.dirtyLogIds ? new Set(options.dirtyLogIds) : null;
  const deletedLogIds = options?.deletedLogIds ?? [];

  try {
    const externalCover = series.cover
      ? await externalizeDataUrlsInValue(stripUndefined(series.cover))
      : null;

    await setDoc(doc(db, 'series', seriesId), {
      id: seriesId,
      order,
      code: capString(series.code, 100),
      title: capString(series.title || 'Untitled', 300),
      subtitle: capString(series.subtitle, 400),
      author: capString(series.author, 200),
      year: capString(series.year, 40),
      spineColor: capString(series.spineColor, 32),
      spineInk: capString(series.spineInk, 32),
      accentColor: capString(series.accentColor, 32),
      characters: Array.isArray(series.characters)
        ? series.characters.slice(0, 100).map(String)
        : [],
      pairings: Array.isArray(series.pairings)
        ? series.pairings.slice(0, 100).map(String)
        : [],
      tags: Array.isArray(series.tags) ? series.tags.slice(0, 100).map(String) : [],
      synopsis: capString(series.synopsis, 10000),
      cover: externalCover,
      updatedAt: serverTimestamp(),
    });

    if (includeLogs) {
      for (let i = 0; i < series.logs.length; i++) {
        const log = series.logs[i];
        if (dirtyLogIds && !dirtyLogIds.has(log.id)) continue;
        await saveLogToFirestore(seriesId, log, i);
      }

      if (deletedLogIds.length > 0) {
        await Promise.all(
          deletedLogIds.map((lid) => deleteLogFromFirestore(seriesId, lid))
        );
      } else if (!dirtyLogIds) {
        // Full sync (used during backup restore / migration)
        const existingLogs = await getDocs(collection(db, 'series', seriesId, 'logs'));
        const activeIds = new Set(series.logs.map((l) => sanitizeFirestoreId(l.id, 'log')));
        for (const lDoc of existingLogs.docs) {
          if (!activeIds.has(lDoc.id)) {
            await deleteLogFromFirestore(seriesId, lDoc.id);
          }
        }
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `series/${seriesId}`);
  }
}

export async function deleteLogFromFirestore(
  seriesIdRaw: string,
  logIdRaw: string
): Promise<void> {
  const seriesId = sanitizeFirestoreId(seriesIdRaw, 'ser');
  const logId = sanitizeFirestoreId(logIdRaw, 'log');
  try {
    const subcollections = ['turns', 'contentChunks', 'htmlChunks'] as const;
    await Promise.all(
      subcollections.map(async (sub) => {
        const snap = await getDocs(collection(db, 'series', seriesId, 'logs', logId, sub));
        if (snap.empty) return;
        for (let i = 0; i < snap.docs.length; i += 20) {
          const batch = writeBatch(db);
          snap.docs.slice(i, i + 20).forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
      })
    );
    await deleteDoc(doc(db, 'series', seriesId, 'logs', logId));
    logDetailCache.delete(`${seriesId}/${logId}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `series/${seriesId}/logs/${logId}`);
  }
}

export async function deleteSeriesFromFirestore(seriesIdRaw: string): Promise<void> {
  const seriesId = sanitizeFirestoreId(seriesIdRaw, 'ser');
  try {
    const logsSnap = await getDocs(collection(db, 'series', seriesId, 'logs'));
    await Promise.all(logsSnap.docs.map((lDoc) => deleteLogFromFirestore(seriesId, lDoc.id)));
    await deleteDoc(doc(db, 'series', seriesId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `series/${seriesId}`);
  }
}

// ============================================================
// ADMIN MIGRATION: NON-DESTRUCTIVE Local (localStorage + IndexedDB) -> Firestore
// ============================================================

export interface MigrationSummary {
  mediaAssets: number;
  blueprintPairs: number;
  pairArchiveItems: number;
  letterIntro: boolean;
  seriesCount: number;
  logCount: number;
}

export async function fetchMigrationStatus(): Promise<{
  updatedAt?: string;
  counts?: Record<string, number>;
} | null> {
  try {
    const snap = await getDoc(doc(db, 'site', 'migrationStatus'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    const ts = data.updatedAt as { toDate?: () => Date } | undefined;
    return {
      updatedAt: ts?.toDate ? ts.toDate().toISOString() : undefined,
      counts:
        data.counts && typeof data.counts === 'object'
          ? (data.counts as Record<string, number>)
          : undefined,
    };
  } catch {
    return null;
  }
}

export async function migrateLocalDataToFirestore(
  adminEmail: string,
  onProgress?: (message: string) => void
): Promise<MigrationSummary> {
  const summary: MigrationSummary = {
    mediaAssets: 0,
    blueprintPairs: 0,
    pairArchiveItems: 0,
    letterIntro: false,
    seriesCount: 0,
    logCount: 0,
  };

  // 1. Upload all IndexedDB binary image assets to chunked /media/{assetId} (+ sibling __thumb)
  onProgress?.('브라우저(IndexedDB) 이미지 자산을 서버로 옮기는 중...');
  const localAssets = await storageAdapter.exportAllAssetsAsBase64();
  const assetEntries = Object.entries(localAssets);
  for (let i = 0; i < assetEntries.length; i++) {
    const [assetId, info] = assetEntries[i];
    onProgress?.(`이미지 업로드 중 (${i + 1}/${assetEntries.length}): ${info.name}`);
    await uploadDataUrlToFsMedia(info.dataUrl, {
      id: assetId,
      name: info.name,
      mimeType: info.mimeType,
      skipIfExists: true,
    });
    summary.mediaAssets += 1;
  }

  // 2. Migrate IndexedDB ArchiveState (site/meta + series + logs)
  onProgress?.('로그 아카이브 및 사이트 메타데이터를 옮기는 중...');
  const { state: idbState } = await loadArchiveStateFromIDB(INITIAL_ARCHIVE_STATE);
  await saveSiteMetaToFirestore(idbState.meta);

  for (let i = 0; i < idbState.series.length; i++) {
    const s = idbState.series[i];
    onProgress?.(`로그 아카이브 저장 중 (${i + 1}/${idbState.series.length}): ${s.title}`);
    await saveSeriesToFirestore(s, i, { includeLogs: true });
    summary.seriesCount += 1;
    summary.logCount += s.logs.length;
  }

  // 3. Migrate MAIN Blueprint Pairs (localStorage)
  try {
    const rawBp = localStorage.getItem(BLUEPRINT_LS_KEY);
    if (rawBp) {
      const parsed = JSON.parse(rawBp) as unknown;
      if (Array.isArray(parsed) && parsed.length > 0) {
        onProgress?.('메인 화면(Bianco) 구성을 옮기는 중...');
        const items = parsed.slice(0, 1) as BlueprintPairItem[];
        for (let i = 0; i < items.length; i++) {
          await saveBlueprintPairToFirestore(items[i], i);
          summary.blueprintPairs += 1;
        }
      }
    }
  } catch (err) {
    console.warn('Blueprint pair migration skipped:', err);
  }

  // 4. Migrate Letter Intro Modal (localStorage)
  try {
    const rawLetter = localStorage.getItem(LETTER_LS_KEY);
    if (rawLetter) {
      const parsed = JSON.parse(rawLetter) as LetterIntroProfile;
      if (parsed && typeof parsed === 'object') {
        onProgress?.('편지지 자기소개 데이터를 옮기는 중...');
        await saveLetterIntroToFirestore(parsed);
        summary.letterIntro = true;
      }
    }
  } catch (err) {
    console.warn('Letter intro migration skipped:', err);
  }

  // 5. Migrate PAIR ARCHIVE dossiers (localStorage)
  try {
    const rawPair = localStorage.getItem(PAIR_ARCHIVE_LS_KEY);
    if (rawPair) {
      const parsed = JSON.parse(rawPair) as unknown;
      if (Array.isArray(parsed) && parsed.length > 0) {
        onProgress?.('페어 아카이브 서류철을 옮기는 중...');
        for (let i = 0; i < parsed.length; i++) {
          const item = parsed[i] as PairArchiveItem;
          onProgress?.(`페어 아카이브 저장 중 (${i + 1}/${parsed.length}): ${item.title}`);
          await savePairArchiveItemToFirestore(item, i);
          summary.pairArchiveItems += 1;
        }
      }
    }
  } catch (err) {
    console.warn('Pair archive migration skipped:', err);
  }

  // 6. Save admin-only migration status record (never deletes local data!)
  await setDoc(doc(db, 'site', 'migrationStatus'), {
    adminEmail: capString(adminEmail, 200),
    counts: {
      mediaAssets: summary.mediaAssets,
      blueprintPairs: summary.blueprintPairs,
      pairArchiveItems: summary.pairArchiveItems,
      letterIntro: summary.letterIntro ? 1 : 0,
      seriesCount: summary.seriesCount,
      logCount: summary.logCount,
    },
    updatedAt: serverTimestamp(),
  });

  onProgress?.('데이터 이전이 완료되었습니다. 기존 브라우저 데이터는 그대로 보관됩니다.');
  return summary;
}
