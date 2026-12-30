import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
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
  hydrateFsMediaRefsInValue,
  sanitizeFirestoreId,
  uploadDataUrlToFsMedia,
} from './mediaStore';
import { loadArchiveStateFromIDB, storageAdapter } from '../modules/storage';
import { INITIAL_ARCHIVE_STATE } from '../modules/seedData';

const TEXT_CHUNK_SIZE = 340_000;
const BLUEPRINT_LS_KEY = 'bianco_blueprint_pair_archive_v1';
const PAIR_ARCHIVE_LS_KEY = 'bianco_analog_pair_archive_v1';
const LETTER_LS_KEY = 'bianco_letter_intro_v1';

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

// ============================================================
// SITE META (/site/meta)
// ============================================================

export async function fetchSiteMetaFromFirestore(): Promise<Partial<ArchiveState['meta']> | null> {
  try {
    const snap = await getDoc(doc(db, 'site', 'meta'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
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
  } catch (error) {
    console.error('fetchSiteMetaFromFirestore error:', error);
    return null;
  }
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
// LETTER INTRO (/site/letterIntro)
// ============================================================

export async function fetchLetterIntroFromFirestore(): Promise<LetterIntroProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'site', 'letterIntro'));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    const hydrated = await hydrateFsMediaRefsInValue(raw);
    return {
      envelopeTag: String(hydrated.envelopeTag ?? ''),
      envelopeQuote: String(hydrated.envelopeQuote ?? ''),
      ribbonText: String(hydrated.ribbonText ?? ''),
      headerLine: String(hydrated.headerLine ?? ''),
      dateLine: String(hydrated.dateLine ?? ''),
      nickname: String(hydrated.nickname ?? 'Bianco'),
      bio: String(hydrated.bio ?? ''),
      contactLabel: String(hydrated.contactLabel ?? ''),
      contactUrl: String(hydrated.contactUrl ?? ''),
      keywords: String(hydrated.keywords ?? ''),
      stampImage: String(hydrated.stampImage ?? ''),
    };
  } catch (error) {
    console.error('fetchLetterIntroFromFirestore error:', error);
    return null;
  }
}

export async function saveLetterIntroToFirestore(profile: LetterIntroProfile): Promise<void> {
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
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'site/letterIntro');
  }
}

// ============================================================
// MAIN BLUEPRINT PAIRS (/blueprintPairs/{pairId})
// ============================================================

export async function fetchBlueprintPairsFromFirestore(): Promise<BlueprintPairItem[] | null> {
  try {
    const q = query(collection(db, 'blueprintPairs'), orderBy('order', 'asc'), limit(20));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const docs = snap.docs.map((d) => d.data() as BlueprintPairItem & { order?: number });
    const hydrated = await hydrateFsMediaRefsInValue(docs);
    return hydrated.map(({ order: _order, ...rest }) => {
      void _order;
      return rest as BlueprintPairItem;
    });
  } catch (error) {
    console.error('fetchBlueprintPairsFromFirestore error:', error);
    return null;
  }
}

export async function saveBlueprintPairToFirestore(
  pair: BlueprintPairItem,
  order: number
): Promise<void> {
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
// PAIR ARCHIVE (/pairArchive/{pairId})
// ============================================================

export async function fetchPairArchiveFromFirestore(): Promise<PairArchiveItem[] | null> {
  try {
    const q = query(collection(db, 'pairArchive'), orderBy('order', 'asc'), limit(100));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const docs = snap.docs.map((d) => d.data() as PairArchiveItem & { order?: number });
    const hydrated = await hydrateFsMediaRefsInValue(docs);
    return hydrated.map(({ order: _order, ...rest }) => {
      void _order;
      return rest as PairArchiveItem;
    });
  } catch (error) {
    console.error('fetchPairArchiveFromFirestore error:', error);
    return null;
  }
}

export async function savePairArchiveItemToFirestore(
  pair: PairArchiveItem,
  order: number
): Promise<void> {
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

async function fetchLogSubData(
  seriesId: string,
  logId: string,
  meta: Record<string, unknown>
): Promise<SeriesLog> {
  let content = typeof meta.content === 'string' ? meta.content : '';
  let html = typeof meta.html === 'string' ? meta.html : '';
  let turns: LogTurn[] | undefined;

  const contentChunkCount =
    typeof meta.contentChunkCount === 'number' ? meta.contentChunkCount : 0;
  if (contentChunkCount > 0) {
    const snap = await getDocs(
      collection(db, 'series', seriesId, 'logs', logId, 'contentChunks')
    );
    const ordered = snap.docs
      .map((d) => d.data() as { index?: number; data?: string })
      .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
    content = ordered.map((c) => c.data ?? '').join('');
  }

  const htmlChunkCount = typeof meta.htmlChunkCount === 'number' ? meta.htmlChunkCount : 0;
  if (htmlChunkCount > 0) {
    const snap = await getDocs(collection(db, 'series', seriesId, 'logs', logId, 'htmlChunks'));
    const ordered = snap.docs
      .map((d) => d.data() as { index?: number; data?: string })
      .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
    html = ordered.map((c) => c.data ?? '').join('');
  }

  if (meta.isTurnBased === true) {
    const snap = await getDocs(collection(db, 'series', seriesId, 'logs', logId, 'turns'));
    turns = snap.docs
      .map((d) => d.data() as { index?: number; turn?: LogTurn })
      .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
      .map((entry) => entry.turn!)
      .filter(Boolean);
  }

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
    turns,
    updatedAt:
      meta.updatedAt && typeof meta.updatedAt === 'string'
        ? meta.updatedAt
        : new Date().toISOString(),
  };
}

export async function fetchAllSeriesFromFirestore(): Promise<SeriesVolume[] | null> {
  try {
    const seriesQuery = query(collection(db, 'series'), orderBy('order', 'asc'), limit(100));
    const seriesSnap = await getDocs(seriesQuery);
    if (seriesSnap.empty) return null;

    const results: SeriesVolume[] = [];
    for (const sDoc of seriesSnap.docs) {
      const sData = sDoc.data() as Record<string, unknown>;
      const seriesId = sDoc.id;
      const logsQuery = query(
        collection(db, 'series', seriesId, 'logs'),
        orderBy('order', 'asc'),
        limit(200)
      );
      const logsSnap = await getDocs(logsQuery);
      const logs: SeriesLog[] = [];
      for (const lDoc of logsSnap.docs) {
        const log = await fetchLogSubData(
          seriesId,
          lDoc.id,
          lDoc.data() as Record<string, unknown>
        );
        logs.push(log);
      }

      results.push({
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
      });
    }

    return results;
  } catch (error) {
    console.error('fetchAllSeriesFromFirestore error:', error);
    return null;
  }
}

export async function saveLogToFirestore(
  seriesIdRaw: string,
  log: SeriesLog,
  order: number
): Promise<void> {
  const seriesId = sanitizeFirestoreId(seriesIdRaw, 'ser');
  const logId = sanitizeFirestoreId(log.id, 'log');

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

    // Remove extra trailing turns if a turn was deleted
    if (isTurnBased) {
      const existingTurns = await getDocs(
        collection(db, 'series', seriesId, 'logs', logId, 'turns')
      );
      const stale = existingTurns.docs.filter((d) => {
        const idx = Number((d.data() as { index?: number }).index ?? d.id);
        return !Number.isFinite(idx) || idx >= turnsList.length;
      });
      for (const sDoc of stale) {
        await deleteDoc(sDoc.ref);
      }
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
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `series/${seriesId}/logs/${logId}`);
  }
}

export async function saveSeriesToFirestore(
  series: SeriesVolume,
  order: number,
  options?: { includeLogs?: boolean }
): Promise<void> {
  const seriesId = sanitizeFirestoreId(series.id, 'ser');
  const includeLogs = options?.includeLogs !== false;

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
        await saveLogToFirestore(seriesId, series.logs[i], i);
      }

      // Remove logs deleted locally from this series
      const existingLogs = await getDocs(collection(db, 'series', seriesId, 'logs'));
      const activeIds = new Set(series.logs.map((l) => sanitizeFirestoreId(l.id, 'log')));
      for (const lDoc of existingLogs.docs) {
        if (!activeIds.has(lDoc.id)) {
          await deleteLogFromFirestore(seriesId, lDoc.id);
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
    for (const sub of subcollections) {
      const snap = await getDocs(collection(db, 'series', seriesId, 'logs', logId, sub));
      for (const d of snap.docs) {
        await deleteDoc(d.ref);
      }
    }
    await deleteDoc(doc(db, 'series', seriesId, 'logs', logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `series/${seriesId}/logs/${logId}`);
  }
}

export async function deleteSeriesFromFirestore(seriesIdRaw: string): Promise<void> {
  const seriesId = sanitizeFirestoreId(seriesIdRaw, 'ser');
  try {
    const logsSnap = await getDocs(collection(db, 'series', seriesId, 'logs'));
    for (const lDoc of logsSnap.docs) {
      await deleteLogFromFirestore(seriesId, lDoc.id);
    }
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
  verified: boolean;
  verificationErrors: string[];
}

export async function fetchMigrationStatus(): Promise<{
  updatedAt?: string;
  counts?: Record<string, number>;
  verified?: boolean;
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
      verified: typeof data.verified === 'boolean' ? data.verified : undefined,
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
    verified: false,
    verificationErrors: [],
  };

  const writtenMediaIds: string[] = [];
  const writtenSeries: { id: string; logCount: number }[] = [];
  const writtenBpIds: string[] = [];
  const writtenPairIds: string[] = [];

  // 1. Upload all IndexedDB binary image assets to chunked /media/{assetId}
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
    writtenMediaIds.push(sanitizeFirestoreId(assetId, 'media'));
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
    writtenSeries.push({ id: sanitizeFirestoreId(s.id, 'ser'), logCount: s.logs.length });
    summary.seriesCount += 1;
    summary.logCount += s.logs.length;
  }

  // 3. Migrate MAIN Blueprint Pairs (localStorage, read-only)
  try {
    const rawBp = localStorage.getItem(BLUEPRINT_LS_KEY);
    if (rawBp) {
      const parsed = JSON.parse(rawBp) as unknown;
      if (Array.isArray(parsed) && parsed.length > 0) {
        onProgress?.('메인 화면(Bianco) 구성을 옮기는 중...');
        const items = parsed.slice(0, 1) as BlueprintPairItem[];
        for (let i = 0; i < items.length; i++) {
          await saveBlueprintPairToFirestore(items[i], i);
          writtenBpIds.push(sanitizeFirestoreId(items[i].id, 'bp_pair'));
          summary.blueprintPairs += 1;
        }
      }
    }
  } catch (err) {
    summary.verificationErrors.push(
      `메인 화면 이전 오류: ${err instanceof Error ? err.message : '알 수 없는 오류'}`
    );
  }

  // 4. Migrate Letter Intro Modal (localStorage, read-only)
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
    summary.verificationErrors.push(
      `편지지 이전 오류: ${err instanceof Error ? err.message : '알 수 없는 오류'}`
    );
  }

  // 5. Migrate PAIR ARCHIVE dossiers (localStorage, read-only)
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
          writtenPairIds.push(sanitizeFirestoreId(item.id, 'pair'));
          summary.pairArchiveItems += 1;
        }
      }
    }
  } catch (err) {
    summary.verificationErrors.push(
      `페어 아카이브 이전 오류: ${err instanceof Error ? err.message : '알 수 없는 오류'}`
    );
  }

  // 6. Read-back verification from Firestore (never deletes local data!)
  onProgress?.('서버에서 저장된 데이터를 다시 읽어 검증하는 중...');
  try {
    const metaSnap = await getDoc(doc(db, 'site', 'meta'));
    if (!metaSnap.exists()) {
      summary.verificationErrors.push('site/meta 문서를 서버에서 다시 읽지 못했습니다.');
    }
  } catch (err) {
    summary.verificationErrors.push(
      `site/meta 검증 실패: ${err instanceof Error ? err.message : '읽기 오류'}`
    );
  }

  for (const mediaId of writtenMediaIds) {
    try {
      const metaSnap = await getDoc(doc(db, 'media', mediaId));
      if (!metaSnap.exists()) {
        summary.verificationErrors.push(`이미지(${mediaId}) 메타 문서를 찾지 못했습니다.`);
        continue;
      }
      const expectedChunks = Number((metaSnap.data() as { chunkCount?: number }).chunkCount ?? 1);
      const chunksSnap = await getDocs(collection(db, 'media', mediaId, 'chunks'));
      if (chunksSnap.size < expectedChunks) {
        summary.verificationErrors.push(
          `이미지(${mediaId}) 조각 누락: ${chunksSnap.size}/${expectedChunks}`
        );
      }
    } catch (err) {
      summary.verificationErrors.push(
        `이미지(${mediaId}) 검증 실패: ${err instanceof Error ? err.message : '읽기 오류'}`
      );
    }
  }

  for (const entry of writtenSeries) {
    try {
      const sSnap = await getDoc(doc(db, 'series', entry.id));
      if (!sSnap.exists()) {
        summary.verificationErrors.push(`작품(${entry.id}) 문서를 찾지 못했습니다.`);
        continue;
      }
      const logsSnap = await getDocs(collection(db, 'series', entry.id, 'logs'));
      if (logsSnap.size < entry.logCount) {
        summary.verificationErrors.push(
          `작품(${entry.id}) 로그 수 불일치: ${logsSnap.size}/${entry.logCount}`
        );
      }
    } catch (err) {
      summary.verificationErrors.push(
        `작품(${entry.id}) 검증 실패: ${err instanceof Error ? err.message : '읽기 오류'}`
      );
    }
  }

  for (const bpId of writtenBpIds) {
    try {
      const snap = await getDoc(doc(db, 'blueprintPairs', bpId));
      if (!snap.exists()) {
        summary.verificationErrors.push(`메인 구성(${bpId})을 찾지 못했습니다.`);
      }
    } catch (err) {
      summary.verificationErrors.push(
        `메인 구성(${bpId}) 검증 실패: ${err instanceof Error ? err.message : '읽기 오류'}`
      );
    }
  }

  if (summary.letterIntro) {
    try {
      const snap = await getDoc(doc(db, 'site', 'letterIntro'));
      if (!snap.exists()) {
        summary.verificationErrors.push('편지지(site/letterIntro) 문서를 찾지 못했습니다.');
      }
    } catch (err) {
      summary.verificationErrors.push(
        `편지지 검증 실패: ${err instanceof Error ? err.message : '읽기 오류'}`
      );
    }
  }

  for (const pairId of writtenPairIds) {
    try {
      const snap = await getDoc(doc(db, 'pairArchive', pairId));
      if (!snap.exists()) {
        summary.verificationErrors.push(`페어(${pairId}) 문서를 찾지 못했습니다.`);
      }
    } catch (err) {
      summary.verificationErrors.push(
        `페어(${pairId}) 검증 실패: ${err instanceof Error ? err.message : '읽기 오류'}`
      );
    }
  }

  summary.verified = summary.verificationErrors.length === 0;

  // 7. Save admin-only migration status record (never deletes local data!)
  await setDoc(doc(db, 'site', 'migrationStatus'), {
    adminEmail: capString(adminEmail, 200),
    verified: summary.verified,
    verificationErrorCount: summary.verificationErrors.length,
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

  onProgress?.(
    summary.verified
      ? '데이터 이전 및 서버 재조회 검증이 완료되었습니다. 기존 브라우저 데이터는 그대로 보관됩니다.'
      : `데이터 이전은 마쳤으나 ${summary.verificationErrors.length}건의 검증 경고/오류가 있습니다. 기존 브라우저 데이터는 삭제되지 않았습니다.`
  );
  return summary;
}
