export type AppView = 'home' | 'shelf' | 'profiles';

export interface ImageCrop {
  zoom: number;
  panX: number; // -50 to 50 percent offset
  panY: number; // -50 to 50 percent offset
}

export interface ImageSlotValue {
  assetId?: string;
  fallbackSrc?: string;
  alt?: string;
  crop?: ImageCrop;
}

export interface DDayItem {
  id: string;
  label: string;
  date: string; // YYYY-MM-DD
  note?: string;
}

export type LogSortMode = 'volume-date' | 'newest' | 'oldest' | 'title';

export type DuplicateStrategy = 'overwrite' | 'skip' | 'keep-both';

export interface LogImportIssue {
  index: number; // 1-based item index (0 for root/syntax error)
  field?: string;
  message: string;
}

export interface HomeProfileMeta {
  nickname: string;
  bio: string;
  hashtags: string[];
  avatar?: ImageSlotValue;
}

export interface PetStateMeta {
  name: string;
  hunger: number;        // 0..100 (100 = full)
  mood: number;          // 0..100 (100 = joyful)
  energy: number;        // 0..100 (100 = rested)
  sleeping: boolean;
  lastUpdatedAt: number; // epoch ms
  shellImage?: ImageSlotValue;
  charmImage?: ImageSlotValue;
  spriteImage?: ImageSlotValue;
  spritePreset?: 'cat' | 'retriever';
}

export interface ArchiveMeta {
  siteTitle: string;
  wallpaper?: ImageSlotValue;
  wallpaperScrim: number; // 0.35 to 0.94
  ddays: DDayItem[];
  activeView: AppView;
  activeSeriesIndex: number;
  logSortMode?: LogSortMode;
  homeProfile?: HomeProfileMeta;
  petState?: PetStateMeta;
}

export type TurnImage =
  | string
  | {
      url?: string;
      imageUrl?: string;
      src?: string;
      alt?: string;
      caption?: string;
      assetId?: string;
      [key: string]: unknown;
    };

export interface TurnMessage {
  content?: string | null;
  images?: TurnImage[];
  [key: string]: unknown;
}

export interface TurnReply {
  content?: string | null;
  images?: TurnImage[];
  [key: string]: unknown;
}

export interface LogTurn {
  label?: string;
  user?: TurnMessage | null;
  replies?: TurnReply[];
  [key: string]: unknown;
}

export interface LogMemory {
  title?: string;
  summary?: string;
  [key: string]: unknown;
}

export interface LogCoverMeta {
  imageUrl?: string;
  [key: string]: unknown;
}

export interface SeriesLog {
  id: string;
  volume?: number;
  title: string;
  subtitle?: string;
  author?: string;
  createdAt?: string;
  date?: string; // YYYY-MM-DD or '' if undated
  content?: string;
  tags?: string[];
  images?: string[]; // IndexedDB assetIds (no raw URLs)
  turns?: LogTurn[];
  memories?: LogMemory[];
  userNote?: string;
  cover?: LogCoverMeta;
  /** Original raw JSON object preserved losslessly for round-trip export */
  rawSource?: Record<string, unknown>;
  chapterCode: string;
  summary: string;
  html: string;
  draftHtml?: string;
  updatedAt: string;
  wordCount: number;
}

export interface SeriesVolume {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  author: string;
  year: string;
  spineColor: string;
  spineInk: string;
  accentColor?: string;
  characters: string[];
  pairings: string[];
  tags: string[];
  synopsis: string;
  cover: ImageSlotValue;
  logs: SeriesLog[];
  updatedAt: string;
}

export interface ProfileGalleryItem {
  id: string;
  assetId?: string | null;
  image: ImageSlotValue;
  caption: string;
  addedAt: string;
}

export interface PairPartnerSlot {
  name: string;
  age: string;
  personality: string;
  role: string;
  bio: string;
  relationNote: string;
  tags: string[];
  fullBodyAssetId: string | null;
  fullBodyCrop?: ImageCrop;
}

/**
 * Single-Character Dossier schema (#001 layout) with optional Pair Detail partner.
 */
export interface CharacterProfile {
  id: string;
  sortOrder: number;
  code: string;          // e.g. "#001"
  name: string;          // [이름]
  engName: string;       // oversized background typography
  age: string;           // [나이]
  personality: string;   // [성격]
  role: string;          // [역할 / 키워드]
  bio: string;           // [소개]
  relationNote: string;  // [상대를 향한 서술]
  tags: string[];
  accentColor: string;   // assigned character color block
  artworkAssetId: string | null;
  artworkCrop?: ImageCrop;
  fullBodyAssetId: string | null;
  fullBodyCrop?: ImageCrop;
  pairLabel: string;     // [페어명]
  partner: PairPartnerSlot | null;
  galleryAssetIds: string[];
  gallery: ProfileGalleryItem[];
  quotes: string[];
  linkedSeriesIds: string[];
  updatedAt: string;
}

export interface ArchiveState {
  version: number;
  meta: ArchiveMeta;
  series: SeriesVolume[];
  profiles: CharacterProfile[];
}

export interface StoredAssetRecord {
  id: string;
  mimeType: string;
  name: string;
  size: number;
  createdAt: string;
  blob: Blob;
}

export interface StorageAdapter {
  uploadImage: (file: File, options?: { maxDimension?: number; quality?: number }) => Promise<{
    assetId: string;
    previewUrl: string;
    mimeType: string;
    size: number;
    name: string;
  }>;
  getAssetBlob: (assetId: string) => Promise<Blob | null>;
  getAssetUrl: (assetId: string, options?: { variant?: 'thumb' | 'full' }) => Promise<string | null>;
  deleteAsset: (assetId: string) => Promise<void>;
  listAssetIds: () => Promise<string[]>;
  exportAllAssetsAsBase64: () => Promise<Record<string, { mimeType: string; name: string; dataUrl: string }>>;
  importAssetsFromBase64: (
    assets: Record<string, { mimeType: string; name: string; dataUrl: string }>
  ) => Promise<void>;
}
