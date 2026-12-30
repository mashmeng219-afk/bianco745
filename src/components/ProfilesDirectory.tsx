import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpRight,
  BookOpen,
  Edit3,
  Eye,
  ImagePlus,
  Plus,
  Quote,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  CharacterProfile,
  ImageSlotValue,
  PairPartnerSlot,
  ProfileGalleryItem,
  SeriesVolume,
} from '../types';
import {
  extractAssetIdsFromFileOrEvent,
  generateId,
  storageAdapter,
} from '../modules/storage';
import { ImageSlot, useResolvedImageUrl } from './ImageSlot';
import { PairCardDeck } from './character/PairCardDeck';
import {
  ArchWindowFrame,
  CompassRoseOrnament,
  CoralBranchOrnament,
  CornerFiligree,
  CrosshairMark,
  FullBodyPlaceholderFrame,
  PortraitRingFrame,
  SeaweedKelpOrnament,
  ShellEtchingOrnament,
  StarburstCluster,
  WaveDividerSvg,
} from './character/CharacterOrnaments';
import nauticalChartImg from '../assets/images/nautical_chart_clean.jpg';

interface ProfilesDirectoryProps {
  profiles: CharacterProfile[];
  series: SeriesVolume[];
  onChangeProfiles: (next: CharacterProfile[]) => void;
  onOpenSeriesById: (seriesId: string) => void;
}

const ACCENT_SWATCHES = [
  '#4680FF',
  '#2563EB',
  '#4FA89A',
  '#1D4ED8',
  '#64748B',
  '#0F766E',
  '#1E3A8A',
];

function createEmptyPartner(): PairPartnerSlot {
  return {
    name: '',
    age: '',
    personality: '',
    role: '',
    bio: '',
    relationNote: '',
    tags: [],
    fullBodyAssetId: null,
    fullBodyCrop: { zoom: 1, panX: 0, panY: 0 },
  };
}

function asSlot(
  assetId: string | null | undefined,
  alt: string,
  crop?: ImageSlotValue['crop']
): ImageSlotValue | undefined {
  if (!assetId) return undefined;
  return { assetId, alt, crop };
}

function orUnentered(val?: string | null): string {
  if (!val || !val.trim()) return '미입력';
  return val.trim();
}

/**
 * Optionally extracts a color swatch from existing character tags without
 * altering the storage schema (e.g. "눈:#4680FF" or "hair:#1A202C").
 */
function extractTagColor(tags: string[], prefixes: string[]): string | null {
  for (const raw of tags) {
    const t = raw.trim();
    const lower = t.toLowerCase();
    for (const prefix of prefixes) {
      if (lower.startsWith(prefix)) {
        const candidate = t.slice(prefix.length).trim();
        if (/^#[0-9a-fA-F]{3,8}$/.test(candidate)) {
          return candidate;
        }
      }
    }
  }
  return null;
}

function extractTagValue(tags: string[], prefixes: string[]): string | null {
  for (const raw of tags) {
    const t = raw.trim();
    const lower = t.toLowerCase();
    for (const prefix of prefixes) {
      if (lower.startsWith(prefix)) {
        const candidate = t.slice(prefix.length).trim();
        if (candidate) return candidate;
      }
    }
  }
  return null;
}

interface FaceCutProps {
  assetId: string | null | undefined;
  alt: string;
  sizeClass?: string;
  accent?: string;
  fallbackChar?: string;
  lightTone?: boolean;
}

const FaceCutThumb: React.FC<FaceCutProps> = ({
  assetId,
  alt,
  sizeClass = 'w-20 h-20',
  accent = '#4680FF',
  fallbackChar = '?',
  lightTone = false,
}) => {
  const slotVal = useMemo(() => asSlot(assetId, alt), [assetId, alt]);
  const url = useResolvedImageUrl(slotVal);

  return (
    <PortraitRingFrame sizeClass={sizeClass} accent={accent}>
      {url ? (
        <img
          src={url}
          alt={alt}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
          style={{ objectPosition: '50% 14%', transform: 'scale(1.22)', transformOrigin: '50% 18%' }}
        />
      ) : (
        <div
          className={`w-full h-full flex flex-col items-center justify-center text-center select-none ${
            lightTone ? 'bg-[#E5E3DB] text-[#0B0B0D]/45' : 'bg-[#10141C] text-[#F5F5F2]/40'
          }`}
        >
          <span className="font-editorial text-xl leading-none">{fallbackChar}</span>
          <span className="mt-0.5 font-mono text-[8px] tracking-wider">미입력</span>
        </div>
      )}
    </PortraitRingFrame>
  );
};

interface ZoomArchCropProps {
  assetId: string | null | undefined;
  alt: string;
  position: string;
  zoom: number;
  label: string;
  heightClass: string;
  accent?: string;
}

const ZoomArchCrop: React.FC<ZoomArchCropProps> = ({
  assetId,
  alt,
  position,
  zoom,
  label,
  heightClass,
  accent = '#4680FF',
}) => {
  const slotVal = useMemo(() => asSlot(assetId, alt), [assetId, alt]);
  const url = useResolvedImageUrl(slotVal);

  return (
    <ArchWindowFrame
      label={label}
      accent={accent}
      className={`flex-1 min-w-0 ${heightClass}`}
    >
      {url ? (
        <img
          src={url}
          alt={alt}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
          style={{
            objectPosition: position,
            transform: `scale(${zoom})`,
            transformOrigin: position,
          }}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center px-1 text-center select-none">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            className="w-3.5 h-3.5 mb-1 text-[#4680FF]/55"
          >
            <path d="M12 2 L13.4 9.6 L21 11 L13.4 12.4 L12 20 L10.6 12.4 L3 11 L10.6 9.6 Z" fill="currentColor" />
          </svg>
          <span className="font-mono text-[8px] tracking-widest text-[#B8C2CC]/55">
            미입력
          </span>
        </div>
      )}
    </ArchWindowFrame>
  );
};

interface ColorSwatchItemProps {
  label: string;
  color: string | null;
  textValue: string | null;
}

const ColorSwatchItem: React.FC<ColorSwatchItemProps> = ({
  label,
  color,
  textValue,
}) => (
  <div className="flex items-center gap-2 min-w-0">
    <div
      aria-hidden="true"
      className={`w-6 h-6 rounded-full shrink-0 flex items-center justify-center ${
        color
          ? 'border border-[#F5F5F2]/55 shadow-[0_0_10px_rgba(70,128,255,0.28)]'
          : 'border border-dashed border-[#F5F5F2]/30 bg-[#12161E]'
      }`}
      style={color ? { backgroundColor: color } : undefined}
    >
      {!color && <span className="w-1 h-1 rounded-full bg-[#4680FF]/60" />}
    </div>
    <div className="min-w-0 leading-tight">
      <span className="block font-mono text-[8px] tracking-[0.16em] text-[#B8C2CC]/75 uppercase">
        {label}
      </span>
      <span className="block text-[10px] text-[#F5F5F2]/90 truncate">
        {color ? color.toUpperCase() : textValue || '미입력'}
      </span>
    </div>
  </div>
);

interface DetailColumnProps {
  side: 'left' | 'right';
  displayLetter: 'A' | 'B';
  name: string;
  engDisplay: string;
  role: string;
  age: string;
  personality: string;
  bio: string;
  tags: string[];
  accent: string;
  faceAssetId: string | null | undefined;
  zoomAssetId: string | null | undefined;
  codeLabel: string;
  quotes?: string[];
  linkedSeries?: SeriesVolume[];
  onOpenSeriesById?: (sid: string) => void;
  emptyPartnerAction?: () => void;
}

const CharacterSideColumn: React.FC<DetailColumnProps> = ({
  side,
  displayLetter,
  name,
  engDisplay,
  role,
  age,
  personality,
  bio,
  tags,
  accent,
  faceAssetId,
  zoomAssetId,
  codeLabel,
  quotes = [],
  linkedSeries = [],
  onOpenSeriesById,
  emptyPartnerAction,
}) => {
  const isRight = side === 'right';
  const eyeColor = extractTagColor(tags, ['눈:', 'eye:', '눈색:', 'eye color:']);
  const hairColor = extractTagColor(tags, ['머리:', 'hair:', '머리색:', 'hair color:']);
  const eyeText = extractTagValue(tags, ['눈:', 'eye:', '눈색:', 'eye color:']);
  const hairText = extractTagValue(tags, ['머리:', 'hair:', '머리색:', 'hair color:']);
  const visibleTags = tags.filter((t) => {
    const l = t.trim().toLowerCase();
    return !(
      l.startsWith('눈:') ||
      l.startsWith('eye:') ||
      l.startsWith('눈색:') ||
      l.startsWith('eye color:') ||
      l.startsWith('머리:') ||
      l.startsWith('hair:') ||
      l.startsWith('머리색:') ||
      l.startsWith('hair color:')
    );
  });

  if (emptyPartnerAction) {
    return (
      <div className="relative h-full flex flex-col items-center justify-center px-5 py-10 text-center bg-[#0B0B0D] overflow-hidden">
        <span
          aria-hidden="true"
          className="char-faded-display pointer-events-none select-none absolute top-4 right-2 text-[5.5rem] uppercase whitespace-nowrap"
        >
          B
        </span>
        <CrosshairMark className="w-4 h-4 mb-3 opacity-60" color="#4680FF" />
        <p className="font-editorial text-lg text-[#F5F5F2]/85 mb-1">상대 캐릭터 미입력</p>
        <p className="text-[11px] text-[#B8C2CC]/75 leading-relaxed mb-4">
          페어 상대 슬롯이 비어 있습니다.
          <br />
          상대방을 추가해 전신과 프로필을 기록하세요.
        </p>
        <button
          type="button"
          onClick={emptyPartnerAction}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[11px] font-semibold tracking-[0.06em] border border-[#4680FF] text-[#F5F5F2] hover:bg-[#4680FF] transition-colors cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5" />
          상대 추가
        </button>
      </div>
    );
  }

  return (
    <div
      className={`relative h-full flex flex-col bg-[#0B0B0D] overflow-hidden ${
        isRight ? 'text-right' : 'text-left'
      }`}
    >
      {/* Faded oversized serif English name behind content */}
      <div
        aria-hidden="true"
        className={`pointer-events-none select-none absolute top-1 z-0 ${
          isRight ? 'right-[-8px] text-right' : 'left-[-8px] text-left'
        } max-w-[140%] overflow-hidden`}
      >
        <p className="char-faded-display uppercase text-[3.9rem] xl:text-[4.8rem] whitespace-nowrap">
          {engDisplay || `SUBJECT ${displayLetter}`}
        </p>
      </div>

      {/* Subtle hairline vertical micro-type edge */}
      <div
        aria-hidden="true"
        className={`pointer-events-none select-none hidden xl:flex absolute top-6 bottom-6 ${
          isRight ? 'right-1.5' : 'left-1.5'
        } flex-col items-center justify-between font-mono text-[8px] tracking-[0.26em] text-[#B8C2CC]/38 z-0`}
      >
        <span className="book-spine-text uppercase">{codeLabel}</span>
        <span className="w-px flex-1 bg-[#F5F5F2]/12 my-3" />
        <span>{displayLetter}</span>
      </div>

      {/* Scrollable interior column */}
      <div
        className={`relative z-10 flex-1 overflow-y-auto char-col-scroll py-4 space-y-4 ${
          isRight ? 'pl-4 pr-4 xl:pr-6' : 'pr-4 pl-4 xl:pl-6'
        }`}
      >
        {/* Circular face portrait + serif Profile title */}
        <div
          className={`flex items-center gap-3.5 ${
            isRight ? 'flex-row-reverse' : 'flex-row'
          }`}
        >
          <FaceCutThumb
            assetId={faceAssetId}
            alt={name || `캐릭터 ${displayLetter}`}
            sizeClass="w-[72px] h-[72px]"
            accent={accent}
            fallbackChar={displayLetter}
          />

          <div className="min-w-0 flex-1">
            <div
              className={`flex items-center gap-1.5 mb-0.5 ${
                isRight ? 'justify-end' : 'justify-start'
              }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 18 18"
                fill="none"
                className="w-3 h-3 shrink-0"
              >
                <path
                  d="M9 0.5 L10.6 7.4 L17.5 9 L10.6 10.6 L9 17.5 L7.4 10.6 L0.5 9 L7.4 7.4 Z"
                  fill={accent}
                />
              </svg>
              <span className="font-editorial italic text-xs text-[#4680FF] tracking-wide">
                Profile
              </span>
            </div>
            <h2 className="font-editorial text-xl xl:text-2xl font-medium leading-tight text-[#F5F5F2] break-words">
              {orUnentered(name)}
            </h2>
            <p className="mt-0.5 text-[10px] font-mono tracking-[0.06em] text-[#B8C2CC]/80 truncate">
              {codeLabel}
            </p>
          </div>
        </div>

        {/* Fine divider with tiny wave/crosshair */}
        <div
          aria-hidden="true"
          className={`flex items-center gap-2 ${isRight ? 'flex-row-reverse' : 'flex-row'}`}
        >
          <span className="w-1.5 h-1.5 rotate-45 bg-[#4680FF]/85 shrink-0" />
          <span className="h-px flex-1 bg-gradient-to-r from-[#4680FF]/60 via-[#F5F5F2]/20 to-transparent" />
        </div>

        {/* Basic Profile Rows (strictly 미입력 when empty) */}
        <dl className="space-y-2.5 text-[11px]">
          <div className="space-y-0.5">
            <dt className="font-mono text-[9px] tracking-[0.18em] text-[#4680FF] uppercase">
              AGE / 나이
            </dt>
            <dd className="text-[#F5F5F2]/92 leading-snug">{orUnentered(age)}</dd>
          </div>

          <div className="space-y-0.5">
            <dt className="font-mono text-[9px] tracking-[0.18em] text-[#4680FF] uppercase">
              ROLE / 역할
            </dt>
            <dd className="text-[#F5F5F2]/92 leading-snug break-words">
              {orUnentered(role)}
            </dd>
          </div>

          <div className="space-y-0.5">
            <dt className="font-mono text-[9px] tracking-[0.18em] text-[#4680FF] uppercase">
              PERSONALITY / 성격
            </dt>
            <dd className="text-[#F5F5F2]/92 leading-snug break-words">
              {orUnentered(personality)}
            </dd>
          </div>
        </dl>

        {/* Eye Color & Hair Color Swatches (real tag hints or 미입력) */}
        <div
          className={`grid grid-cols-2 gap-2 pt-2 border-t border-[#F5F5F2]/12 ${
            isRight ? 'justify-items-end' : 'justify-items-start'
          }`}
        >
          <ColorSwatchItem label="EYE COLOR" color={eyeColor} textValue={eyeText} />
          <ColorSwatchItem label="HAIR COLOR" color={hairColor} textValue={hairText} />
        </div>

        {/* 3 Staggered Arched Detail-Zoom Windows */}
        <div className="pt-1">
          <div
            className={`flex items-center gap-1.5 mb-1.5 ${
              isRight ? 'justify-end' : 'justify-start'
            }`}
          >
            <span className="font-mono text-[8px] tracking-[0.2em] text-[#B8C2CC]/75 uppercase">
              DETAIL CROPS
            </span>
          </div>
          <div
            className={`flex items-end gap-2 ${
              isRight ? 'flex-row-reverse' : 'flex-row'
            }`}
          >
            <ZoomArchCrop
              assetId={zoomAssetId}
              alt={`${name || displayLetter} 상단 확대`}
              position="50% 18%"
              zoom={2.35}
              label="01"
              heightClass="h-[112px]"
              accent={accent}
            />
            <ZoomArchCrop
              assetId={zoomAssetId}
              alt={`${name || displayLetter} 중앙 확대`}
              position="50% 46%"
              zoom={2.5}
              label="02"
              heightClass="h-[92px]"
              accent={accent}
            />
            <ZoomArchCrop
              assetId={zoomAssetId}
              alt={`${name || displayLetter} 하단 확대`}
              position="50% 78%"
              zoom={2.4}
              label="03"
              heightClass="h-[76px]"
              accent={accent}
            />
          </div>
        </div>

        {/* Trait Tags */}
        <div className="pt-2 border-t border-[#F5F5F2]/12">
          <span className="block font-mono text-[9px] tracking-[0.18em] text-[#4680FF] uppercase mb-1.5">
            TAGS
          </span>
          {visibleTags.length > 0 ? (
            <div
              className={`flex flex-wrap gap-1.5 ${
                isRight ? 'justify-end' : 'justify-start'
              }`}
            >
              {visibleTags.map((tag, i) => (
                <span
                  key={`${tag}-${i}`}
                  className="text-[10px] px-2 py-0.5 border border-[#F5F5F2]/24 text-[#F5F5F2]/88 bg-[#12161E]"
                >
                  #{tag}
                </span>
              ))}
            </div>
          ) : (
            <span className="text-[11px] text-[#B8C2CC]/65">미입력</span>
          )}
        </div>

        {/* Individual Short Bio */}
        <div className="pt-2 border-t border-[#F5F5F2]/12 space-y-1">
          <span className="block font-mono text-[9px] tracking-[0.18em] text-[#4680FF] uppercase">
            NOTE
          </span>
          <p className="text-[11px] leading-relaxed text-[#F5F5F2]/84 whitespace-pre-line break-words">
            {orUnentered(bio)}
          </p>
        </div>

        {/* Quotes (Character A side) */}
        {quotes.length > 0 && (
          <div className="pt-2 border-t border-[#F5F5F2]/12 space-y-1.5">
            <span className="block font-mono text-[9px] tracking-[0.18em] text-[#4680FF] uppercase">
              QUOTES
            </span>
            <ul className="space-y-1.5">
              {quotes.map((q, idx) => (
                <li
                  key={`${q}-${idx}`}
                  className={`font-editorial italic text-[11px] leading-snug text-[#F5F5F2]/86 ${
                    isRight
                      ? 'border-r border-[#4680FF]/70 pr-2.5'
                      : 'border-l border-[#4680FF]/70 pl-2.5'
                  }`}
                >
                  “{q}”
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Linked Series (Character A side) */}
        {linkedSeries.length > 0 && onOpenSeriesById && (
          <div className="pt-2 border-t border-[#F5F5F2]/12 space-y-1.5">
            <span className="block font-mono text-[9px] tracking-[0.18em] text-[#4680FF] uppercase">
              SERIES
            </span>
            <div
              className={`flex flex-wrap gap-1.5 ${
                isRight ? 'justify-end' : 'justify-start'
              }`}
            >
              {linkedSeries.map((ser) => (
                <button
                  key={ser.id}
                  type="button"
                  onClick={() => onOpenSeriesById(ser.id)}
                  className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 border border-[#4680FF]/55 text-[#F5F5F2] hover:bg-[#4680FF] transition-colors cursor-pointer"
                >
                  <BookOpen className="w-2.5 h-2.5 shrink-0" />
                  <span className="truncate max-w-[140px]">{ser.title}</span>
                  <ArrowUpRight className="w-2.5 h-2.5 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const ProfilesDirectory: React.FC<ProfilesDirectoryProps> = ({
  profiles,
  series,
  onChangeProfiles,
  onOpenSeriesById,
}) => {
  const safeProfiles = useMemo(
    () => (Array.isArray(profiles) ? profiles : []),
    [profiles]
  );

  const [viewMode, setViewMode] = useState<'deck' | 'detail'>('deck');
  const [selectedId, setSelectedId] = useState<string>(
    safeProfiles[0]?.id ?? ''
  );
  const [editMode, setEditMode] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [newQuote, setNewQuote] = useState('');
  const galleryInputRef = useRef<HTMLInputElement>(null);

  // ESC closes open overlays first, then returns from detail view back to card deck
  useEffect(() => {
    if (viewMode !== 'detail') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (deleteConfirmId) {
        setDeleteConfirmId(null);
      } else if (editMode) {
        setEditMode(false);
      } else if (galleryOpen) {
        setGalleryOpen(false);
      } else {
        setViewMode('deck');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, editMode, galleryOpen, deleteConfirmId]);

  const activeProfile = useMemo(() => {
    if (safeProfiles.length === 0) return null;
    return safeProfiles.find((p) => p.id === selectedId) ?? safeProfiles[0];
  }, [safeProfiles, selectedId]);

  const updateProfile = (id: string, patch: Partial<CharacterProfile>) => {
    const now = new Date().toISOString();
    onChangeProfiles(
      safeProfiles.map((p) =>
        p.id === id ? { ...p, ...patch, updatedAt: now } : p
      )
    );
  };

  const handleAddCharacter = () => {
    const num = safeProfiles.length + 1;
    const code = `#${String(num).padStart(3, '0')}`;
    const accent = ACCENT_SWATCHES[safeProfiles.length % ACCENT_SWATCHES.length];
    const created: CharacterProfile = {
      id: generateId('chr'),
      sortOrder: num,
      code,
      name: '',
      engName: `CHARACTER ${String(num).padStart(2, '0')}`,
      age: '',
      personality: '',
      role: '',
      bio: '',
      relationNote: '',
      tags: [],
      accentColor: accent,
      artworkAssetId: null,
      artworkCrop: { zoom: 1, panX: 0, panY: 0 },
      fullBodyAssetId: null,
      fullBodyCrop: { zoom: 1, panX: 0, panY: 0 },
      pairLabel: '',
      partner: createEmptyPartner(),
      galleryAssetIds: [],
      gallery: [],
      quotes: [],
      linkedSeriesIds: [],
      updatedAt: new Date().toISOString(),
    };
    onChangeProfiles([...safeProfiles, created]);
    setSelectedId(created.id);
    setViewMode('detail');
    setEditMode(true);
  };

  const handleDeleteCharacter = (id: string) => {
    const remaining = safeProfiles.filter((p) => p.id !== id);
    onChangeProfiles(remaining);
    setDeleteConfirmId(null);
    if (selectedId === id) {
      setSelectedId(remaining[0]?.id ?? '');
      if (remaining.length === 0) {
        setViewMode('deck');
      }
    }
  };

  const linkedSeries = useMemo(() => {
    if (!activeProfile) return [];
    const ids = Array.isArray(activeProfile.linkedSeriesIds)
      ? activeProfile.linkedSeriesIds
      : [];
    return series.filter((s) => ids.includes(s.id));
  }, [activeProfile, series]);

  if (!activeProfile) {
    return (
      <section className="w-full min-h-[calc(100vh-3.5rem)] bg-[#0B0B0D] text-[#F5F5F2] flex flex-col items-center justify-center px-6 py-20 text-center">
        <CrosshairMark className="w-5 h-5 mb-4" color="#4680FF" />
        <span className="font-mono text-[10px] tracking-[0.24em] text-[#4680FF] uppercase mb-2">
          CHARACTER DOSSIER
        </span>
        <h1 className="font-editorial text-3xl sm:text-4xl font-medium mb-3">
          등록된 캐릭터 도시에가 없습니다
        </h1>
        <p className="text-xs text-[#B8C2CC] mb-6">
          첫 번째 캐릭터 페어 시트를 생성해 전신과 설정 정보를 기록하세요.
        </p>
        <button
          type="button"
          onClick={handleAddCharacter}
          className="inline-flex items-center gap-2 bg-[#4680FF] hover:bg-[#3369E6] text-[#F5F5F2] px-5 py-2.5 text-xs font-semibold tracking-[0.06em] cursor-pointer transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          캐릭터 추가
        </button>
      </section>
    );
  }

  const partner = activeProfile.partner;
  const hasRight = partner !== null;
  const safeGallery = Array.isArray(activeProfile.gallery)
    ? activeProfile.gallery
    : [];
  const safeQuotes = Array.isArray(activeProfile.quotes)
    ? activeProfile.quotes
    : [];
  const safeLinkedIds = Array.isArray(activeProfile.linkedSeriesIds)
    ? activeProfile.linkedSeriesIds
    : [];
  const safeTags = Array.isArray(activeProfile.tags) ? activeProfile.tags : [];
  const partnerTags =
    partner && Array.isArray(partner.tags) ? partner.tags : [];

  const updateCurrent = (patch: Partial<CharacterProfile>) =>
    updateProfile(activeProfile.id, patch);

  const updatePartner = (patch: Partial<PairPartnerSlot>) => {
    if (!partner) return;
    updateCurrent({ partner: { ...partner, ...patch } });
  };

  const handleTogglePartner = () => {
    if (hasRight) {
      updateCurrent({ partner: null });
    } else {
      updateCurrent({ partner: createEmptyPartner() });
    }
  };

  const handleSwapSides = () => {
    if (!partner) return;
    updateCurrent({
      name: partner.name,
      age: partner.age,
      personality: partner.personality,
      role: partner.role,
      bio: partner.bio,
      relationNote: partner.relationNote,
      tags: partner.tags,
      fullBodyAssetId: partner.fullBodyAssetId,
      fullBodyCrop: partner.fullBodyCrop,
      partner: {
        name: activeProfile.name,
        age: activeProfile.age,
        personality: activeProfile.personality,
        role: activeProfile.role,
        bio: activeProfile.bio,
        relationNote: activeProfile.relationNote,
        tags: activeProfile.tags,
        fullBodyAssetId: activeProfile.fullBodyAssetId,
        fullBodyCrop: activeProfile.fullBodyCrop,
      },
    });
  };

  const handleGalleryUpload = async (files: File[]) => {
    const added: ProfileGalleryItem[] = [];
    for (const file of files) {
      const uploaded = await storageAdapter.uploadImage(file, {
        maxDimension: 1800,
      });
      added.push({
        id: generateId('gal'),
        assetId: uploaded.assetId,
        image: { assetId: uploaded.assetId, alt: file.name },
        caption: file.name.replace(/\.[^.]+$/, ''),
        addedAt: new Date().toISOString(),
      });
    }
    updateCurrent({
      gallery: [...safeGallery, ...added],
      galleryAssetIds: [
        ...(Array.isArray(activeProfile.galleryAssetIds)
          ? activeProfile.galleryAssetIds
          : []),
        ...added.map((g) => g.assetId!).filter(Boolean),
      ],
    });
  };

  const handleRemoveGalleryItem = (item: ProfileGalleryItem) => {
    if (item.image?.assetId) {
      storageAdapter.deleteAsset(item.image.assetId).catch(() => {});
    }
    updateCurrent({
      gallery: safeGallery.filter((g) => g.id !== item.id),
      galleryAssetIds: (Array.isArray(activeProfile.galleryAssetIds)
        ? activeProfile.galleryAssetIds
        : []
      ).filter((aid) => aid !== item.assetId && aid !== item.image?.assetId),
    });
  };

  const toggleSeriesLink = (seriesId: string) => {
    const next = safeLinkedIds.includes(seriesId)
      ? safeLinkedIds.filter((id) => id !== seriesId)
      : [...safeLinkedIds, seriesId];
    updateCurrent({ linkedSeriesIds: next });
  };

  const handleAddQuote = () => {
    if (!newQuote.trim()) return;
    updateCurrent({ quotes: [...safeQuotes, newQuote.trim()] });
    setNewQuote('');
  };

  // Combine unique keywords from A and B (ignoring color swatch tags)
  const pairKeywords = Array.from(
    new Set(
      [...safeTags, ...partnerTags].filter((t) => {
        const l = t.trim().toLowerCase();
        return !(
          l.startsWith('눈:') ||
          l.startsWith('eye:') ||
          l.startsWith('눈색:') ||
          l.startsWith('머리:') ||
          l.startsWith('hair:') ||
          l.startsWith('머리색:')
        );
      })
    )
  );

  const accentA = '#4680FF';
  const faceA = activeProfile.artworkAssetId ?? activeProfile.fullBodyAssetId;
  const zoomA = activeProfile.fullBodyAssetId ?? activeProfile.artworkAssetId;
  const faceB = partner?.fullBodyAssetId ?? null;

  // Entry view: 3D tumbling pair card deck
  if (viewMode === 'deck') {
    return (
      <PairCardDeck
        profiles={safeProfiles}
        onSelectPair={(id) => {
          setSelectedId(id);
          setEditMode(false);
          setGalleryOpen(false);
          setDeleteConfirmId(null);
          setViewMode('detail');
        }}
        onAddCharacter={handleAddCharacter}
      />
    );
  }

  return (
    <section className="w-full min-h-[calc(100vh-3.5rem)] lg:h-[calc(100vh-3.5rem)] bg-[#06080D] text-[#F5F5F2] flex flex-col overflow-x-hidden lg:overflow-hidden char-detail-enter">
      {/* Compact Archival Index & Action Strip */}
      <div className="shrink-0 w-full px-3 sm:px-5 py-2 bg-[#06080D] border-b border-[#4680FF]/25 flex flex-wrap items-center justify-between gap-2 z-30">
        {/* Left: Character File Index Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full py-0.5">
          <span className="hidden sm:inline font-mono text-[9px] tracking-[0.2em] text-[#4680FF] uppercase mr-1.5">
            DOSSIER ({safeProfiles.length})
          </span>
          {safeProfiles.map((p) => {
            const isAct = p.id === activeProfile.id;
            return (
              <div
                key={p.id}
                onClick={() => {
                  setSelectedId(p.id);
                  setDeleteConfirmId(null);
                }}
                className={`group shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] border cursor-pointer transition-colors ${
                  isAct
                    ? 'bg-[#4680FF] border-[#4680FF] text-[#F5F5F2]'
                    : 'bg-transparent border-[#F5F5F2]/18 text-[#B8C2CC] hover:border-[#F5F5F2]/55 hover:text-[#F5F5F2]'
                }`}
              >
                <span className="font-mono text-[9px] tabular-nums opacity-85">
                  {p.code}
                </span>
                <span className="font-editorial text-xs truncate max-w-[110px]">
                  {orUnentered(p.name)}
                </span>
                {safeProfiles.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteConfirmId((prev) =>
                        prev === p.id ? null : p.id
                      );
                    }}
                    aria-label={`${p.name || p.code} 삭제`}
                    className={`p-0.5 cursor-pointer transition-opacity ${
                      isAct
                        ? 'text-[#F5F5F2]/75 hover:text-white'
                        : 'text-[#B8C2CC]/50 hover:text-[#F87171]'
                    }`}
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Right: Existing Actions */}
        <div className="flex flex-wrap items-center gap-1.5 ml-auto">
          <button
            type="button"
            onClick={handleTogglePartner}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-medium tracking-[0.04em] border border-[#F5F5F2]/22 text-[#B8C2CC] hover:text-[#F5F5F2] hover:border-[#4680FF] transition-colors cursor-pointer"
          >
            <UserPlus className="w-3 h-3" />
            <span>{hasRight ? '우측 숨기기' : '상대 추가'}</span>
          </button>
          {hasRight && (
            <button
              type="button"
              onClick={handleSwapSides}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-medium tracking-[0.04em] border border-[#F5F5F2]/22 text-[#B8C2CC] hover:text-[#F5F5F2] hover:border-[#4680FF] transition-colors cursor-pointer"
            >
              <ArrowLeftRight className="w-3 h-3" />
              <span>좌/우 교대</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setGalleryOpen((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-medium tracking-[0.04em] border transition-colors cursor-pointer ${
              galleryOpen
                ? 'bg-[#4680FF] border-[#4680FF] text-[#F5F5F2]'
                : 'border-[#F5F5F2]/22 text-[#B8C2CC] hover:text-[#F5F5F2] hover:border-[#4680FF]'
            }`}
          >
            <ImagePlus className="w-3 h-3" />
            <span>갤러리 ({safeGallery.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setEditMode((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold tracking-[0.04em] border transition-colors cursor-pointer ${
              editMode
                ? 'bg-[#F5F5F2] border-[#F5F5F2] text-[#0B0B0D]'
                : 'border-[#F5F5F2]/22 text-[#F5F5F2] hover:border-[#4680FF]'
            }`}
          >
            {editMode ? <Eye className="w-3 h-3" /> : <Edit3 className="w-3 h-3" />}
            <span>{editMode ? '보기 모드' : '도시에 편집'}</span>
          </button>
          <button
            type="button"
            onClick={handleAddCharacter}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold tracking-[0.04em] bg-[#4680FF] border border-[#4680FF] text-[#F5F5F2] hover:bg-[#3369E6] transition-colors cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>캐릭터 추가</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditMode(false);
              setGalleryOpen(false);
              setDeleteConfirmId(null);
              setViewMode('deck');
            }}
            aria-label="카드 화면으로 닫기"
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold tracking-[0.06em] border border-[#4680FF]/70 text-[#DCEBFF] hover:bg-[#4680FF] hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-3 h-3" />
            <span>닫기</span>
          </button>
        </div>
      </div>

      {/* Inline Delete Confirm Banner */}
      {deleteConfirmId && (
        <div className="shrink-0 px-4 sm:px-6 py-2 bg-[#3A1116] border-b border-[#F87171]/40 flex items-center justify-between gap-3 text-xs">
          <span className="text-[#FEE2E2]">
            선택한 캐릭터 도시에를 삭제할까요? 이 작업은 되돌릴 수 없습니다.
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleDeleteCharacter(deleteConfirmId)}
              className="px-3 py-1 bg-[#DC2626] text-white text-[11px] font-semibold cursor-pointer"
            >
              삭제
            </button>
            <button
              type="button"
              onClick={() => setDeleteConfirmId(null)}
              className="px-3 py-1 border border-[#FEE2E2]/35 text-[#FEE2E2] text-[11px] cursor-pointer"
            >
              취소
            </button>
          </div>
        </div>
      )}

      {/* Main Spread Wrapper (Desktop fills 100vh minus header & strip) */}
      <div className="relative flex-1 flex flex-col min-h-0">
        {/* TOP ~72%: [A 상세정보 22%] [A 전신 | B 전신 56%] [B 상세정보 22%] */}
        <div className="flex flex-col lg:grid lg:grid-cols-[22%_56%_22%] lg:h-[72%] lg:min-h-[420px] min-h-0 relative">
          {/* LEFT 22% (Desktop col 1 / Mobile order 2): Character A Detail Column */}
          <div className="order-2 lg:order-1 min-h-0 lg:h-full border-t lg:border-t-0 lg:border-r border-[#F5F5F2]/10">
            <CharacterSideColumn
              side="left"
              displayLetter="A"
              name={activeProfile.name}
              engDisplay={activeProfile.engName || activeProfile.name || 'SUBJECT A'}
              role={activeProfile.role}
              age={activeProfile.age}
              personality={activeProfile.personality}
              bio={activeProfile.bio}
              tags={safeTags}
              accent={accentA}
              faceAssetId={faceA}
              zoomAssetId={zoomA}
              codeLabel={`${activeProfile.code} · A`}
              quotes={safeQuotes}
              linkedSeries={linkedSeries}
              onOpenSeriesById={onOpenSeriesById}
            />
          </div>

          {/* CENTER 56% (Desktop col 2 / Mobile order 1): Dual Transparent PNG Full-Body Stage */}
          <div className="order-1 lg:order-2 relative char-stage-bg min-h-[430px] sm:min-h-[500px] lg:min-h-0 lg:h-full overflow-hidden flex flex-col justify-end">
            {/* Layer 1: Faint nautical bathymetric chart backdrop */}
            <img
              src={nauticalChartImg}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-[0.16] mix-blend-screen"
            />

            {/* Layer 2: Soft edge vignette & deep-sea compass/coral ornaments (all pointer-events-none) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 72% 76% at 50% 48%, rgba(11,11,13,0.08) 0%, rgba(11,11,13,0.68) 100%)',
              }}
            />

            {/* Side vertical hairline accents */}
            <div
              aria-hidden="true"
              className="pointer-events-none hidden lg:block absolute inset-y-6 left-0 w-px char-stage-side-line"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none hidden lg:block absolute inset-y-6 right-0 w-px char-stage-side-line"
            />

            {/* Corner delicate double filigree */}
            <CornerFiligree corner="tl" className="absolute top-3 left-3 w-8 h-8 z-0 opacity-85" />
            <CornerFiligree corner="tr" className="absolute top-3 right-3 w-8 h-8 z-0 opacity-85" />

            {/* Subtle oversized serif backdrop typography */}
            <div
              aria-hidden="true"
              className="pointer-events-none select-none absolute inset-x-0 top-3 sm:top-5 px-4 flex justify-between items-start z-0"
            >
              <span className="char-faded-display uppercase text-[3.4rem] sm:text-[5.2rem] xl:text-[6.2rem] truncate max-w-[48%]">
                {activeProfile.engName || 'PAIR'}
              </span>
              <span className="char-faded-display uppercase text-[3.4rem] sm:text-[5.2rem] xl:text-[6.2rem] truncate max-w-[48%] text-right">
                {activeProfile.code}
              </span>
            </div>

            {/* Center hairline nautical compass rose behind both characters */}
            <CompassRoseOrnament className="absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 w-[260px] sm:w-[340px] lg:w-[380px] h-auto z-0 opacity-75" />

            {/* Branching deep-sea coral & kelp silhouettes flanking the stage edges (unified cobalt blue) */}
            <CoralBranchOrnament className="absolute bottom-0 left-[-16px] sm:left-0 w-[120px] sm:w-[155px] h-auto z-0 opacity-80" />
            <CoralBranchOrnament
              flip
              stroke="#7AA7FF"
              className="absolute bottom-0 right-[-16px] sm:right-0 w-[120px] sm:w-[155px] h-auto z-0 opacity-75"
            />
            <SeaweedKelpOrnament
              stroke="#4680FF"
              className="hidden sm:block absolute bottom-2 left-[14%] w-[64px] h-auto z-0 opacity-62"
            />
            <SeaweedKelpOrnament
              flip
              stroke="#7AA7FF"
              className="hidden sm:block absolute bottom-2 right-[14%] w-[64px] h-auto z-0 opacity-56"
            />
            <ShellEtchingOrnament className="hidden sm:block absolute top-[18%] right-[8%] w-[66px] h-auto z-0 opacity-55" />

            {/* Sharp cobalt/white 4-point sparkles */}
            <StarburstCluster className="absolute top-[10%] left-[12%] w-16 h-16 z-0 opacity-85" />
            <StarburstCluster
              color="#F5F5F2"
              className="absolute bottom-[22%] left-1/2 -translate-x-1/2 w-10 h-10 z-0 opacity-65"
            />
            <StarburstCluster className="absolute top-[14%] right-[16%] w-12 h-12 z-0 opacity-75" />

            {/* Subtle vertical specimen micro-type at top-center */}
            <div
              aria-hidden="true"
              className="pointer-events-none select-none absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-2 z-10 font-mono text-[9px] tracking-[0.26em] text-[#B8C2CC]/70 uppercase whitespace-nowrap"
            >
              <span>DEEP-SEA RECORD</span>
              <span className="w-1 h-1 rounded-full bg-[#4680FF]" />
              <span>FULL-BODY PLATE</span>
            </div>

            {/* Layered bottom wave contour line (shared foot datum baseline) */}
            <WaveDividerSvg className="absolute inset-x-0 bottom-0 h-8 w-full z-10 opacity-85" />

            {/* Central Dual Unboxed Full-Body PNG Figures (Feet aligned strictly on bottom edge) */}
            <div
              className={`relative z-20 w-full h-full flex-1 pt-8 px-1 sm:px-4 grid ${
                hasRight ? 'grid-cols-2 gap-1 sm:gap-3' : 'grid-cols-1 max-w-md mx-auto'
              } items-end`}
            >
              {/* Figure A (Left) */}
              <div className="relative h-full min-h-[380px] sm:min-h-[440px] lg:min-h-0 flex items-end justify-center">
                <ImageSlot
                  value={asSlot(
                    activeProfile.fullBodyAssetId,
                    activeProfile.name || '캐릭터 A 전신',
                    activeProfile.fullBodyCrop
                  )}
                  alt={`${activeProfile.name || '캐릭터 A'} 전신`}
                  objectFit="contain"
                  defaultPosition={{ x: 50, y: 100 }}
                  controlsAlwaysVisible={editMode}
                  compactControls={!editMode}
                  emptyLabel="A 전신 투명 PNG 업로드"
                  onChange={(next) =>
                    updateCurrent({
                      fullBodyAssetId: next?.assetId ?? null,
                      fullBodyCrop: next?.crop,
                    })
                  }
                  className="w-full h-full char-figure-shadow overflow-visible"
                  imgClassName="object-bottom"
                  fallbackNode={
                    <FullBodyPlaceholderFrame
                      sideLabel="A"
                      title={
                        activeProfile.name
                          ? `${activeProfile.name} 전신`
                          : 'A 전신 업로드'
                      }
                    />
                  }
                />
              </div>

              {/* Figure B (Right) */}
              {hasRight && partner && (
                <div className="relative h-full min-h-[380px] sm:min-h-[440px] lg:min-h-0 flex items-end justify-center">
                  <ImageSlot
                    value={asSlot(
                      partner.fullBodyAssetId,
                      partner.name || '캐릭터 B 전신',
                      partner.fullBodyCrop
                    )}
                    alt={`${partner.name || '캐릭터 B'} 전신`}
                    objectFit="contain"
                    defaultPosition={{ x: 50, y: 100 }}
                    controlsAlwaysVisible={editMode}
                    compactControls={!editMode}
                    emptyLabel="B 전신 투명 PNG 업로드"
                    onChange={(next) =>
                      updatePartner({
                        fullBodyAssetId: next?.assetId ?? null,
                        fullBodyCrop: next?.crop,
                      })
                    }
                    className="w-full h-full char-figure-shadow overflow-visible"
                    imgClassName="object-bottom"
                    fallbackNode={
                      <FullBodyPlaceholderFrame
                        sideLabel="B"
                        title={
                          partner.name
                            ? `${partner.name} 전신`
                            : 'B 전신 업로드'
                        }
                      />
                    }
                  />
                </div>
              )}
            </div>
          </div>

          {/* RIGHT 22% (Desktop col 3 / Mobile order 3): Character B Detail Column (Mirrored) */}
          <div className="order-3 lg:order-3 min-h-0 lg:h-full border-t lg:border-t-0 lg:border-l border-[#F5F5F2]/10">
            <CharacterSideColumn
              side="right"
              displayLetter="B"
              name={partner?.name ?? ''}
              engDisplay={partner?.name || 'SUBJECT B'}
              role={partner?.role ?? ''}
              age={partner?.age ?? ''}
              personality={partner?.personality ?? ''}
              bio={partner?.bio ?? ''}
              tags={partnerTags}
              accent="#7AA7FF"
              faceAssetId={faceB}
              zoomAssetId={faceB}
              codeLabel={`${activeProfile.code} · B`}
              emptyPartnerAction={!hasRight ? handleTogglePartner : undefined}
            />
          </div>
        </div>

        {/* BOTTOM ~28% (Mobile order 4): Unified Black & Cobalt Blue Pair Introduction Plate */}
        <div className="order-4 relative shrink-0 lg:h-[28%] lg:min-h-[178px] px-2 sm:px-4 pb-2 pt-1.5 bg-[#06080D]">
          <div className="relative h-full w-full rounded-[10px] border border-[#4680FF]/55 bg-[#090D16] text-[#F5F5F2] overflow-hidden flex flex-col justify-between px-4 sm:px-8 py-3 sm:py-3.5 shadow-[inset_0_0_40px_rgba(70,128,255,0.08)]">
            {/* Inner dashed hairline border & faint sea-chart backdrop */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-[5px] rounded-[7px] border border-dashed border-[#4680FF]/28"
            />
            <img
              src={nauticalChartImg}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none select-none absolute right-0 top-0 h-full w-[40%] object-cover opacity-[0.12] mix-blend-screen"
              style={{
                maskImage: 'linear-gradient(to left, rgba(0,0,0,1), rgba(0,0,0,0))',
                WebkitMaskImage:
                  'linear-gradient(to left, rgba(0,0,0,1), rgba(0,0,0,0))',
              }}
            />

            {/* Delicate corner flourishes & background dashed circles */}
            <CornerFiligree corner="tl" className="absolute top-2 left-2 w-6 h-6 opacity-75" />
            <CornerFiligree corner="tr" className="absolute top-2 right-2 w-6 h-6 opacity-75" />
            <svg
              aria-hidden="true"
              viewBox="0 0 220 220"
              fill="none"
              className="pointer-events-none select-none hidden sm:block absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[190px] h-[190px] opacity-28"
            >
              <circle cx="110" cy="110" r="92" stroke="#4680FF" strokeWidth="0.9" strokeDasharray="4 5" />
              <circle cx="110" cy="110" r="62" stroke="#F5F5F2" strokeOpacity="0.4" strokeWidth="0.55" />
            </svg>

            {/* Row 1: Small Circular A & B Face Cuts Connected by Cobalt Route Line to Centered Pair Name */}
            <div className="relative z-10 flex items-center justify-between gap-2 sm:gap-5">
              <div className="flex items-center gap-2.5 shrink-0">
                <FaceCutThumb
                  assetId={faceA}
                  alt={activeProfile.name || '캐릭터 A'}
                  sizeClass="w-11 h-11 sm:w-13 sm:h-13"
                  accent="#4680FF"
                  fallbackChar="A"
                />
                <div className="hidden md:block leading-tight">
                  <span className="block font-mono text-[8px] tracking-[0.18em] text-[#4680FF] uppercase">
                    SUBJECT A
                  </span>
                  <span className="block font-editorial text-sm font-medium text-[#F5F5F2]">
                    {orUnentered(activeProfile.name)}
                  </span>
                </div>
              </div>

              {/* Left Cobalt Dashed Route Line */}
              <div className="hidden sm:flex items-center flex-1 min-w-[40px] max-w-[180px]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#4680FF] shrink-0" />
                <span className="h-px flex-1 border-t border-dashed border-[#4680FF]/70 mx-1.5" />
                <span className="text-[9px] text-[#7AA7FF] font-mono">▸</span>
              </div>

              {/* Center Pair Title */}
              <div className="text-center min-w-0 px-2">
                <span className="block font-mono text-[8px] sm:text-[9px] tracking-[0.24em] text-[#4680FF] uppercase">
                  PAIR RECORD · {activeProfile.code}
                </span>
                <h3 className="font-editorial text-xl sm:text-2xl xl:text-[1.7rem] font-medium text-[#F5F5F2] leading-tight truncate">
                  {orUnentered(activeProfile.pairLabel)}
                </h3>
              </div>

              {/* Right Cobalt Dashed Route Line */}
              <div className="hidden sm:flex items-center flex-1 min-w-[40px] max-w-[180px]">
                <span className="text-[9px] text-[#7AA7FF] font-mono">◂</span>
                <span className="h-px flex-1 border-t border-dashed border-[#4680FF]/70 mx-1.5" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#7AA7FF] shrink-0" />
              </div>

              <div className="flex items-center gap-2.5 shrink-0 text-right">
                <div className="hidden md:block leading-tight">
                  <span className="block font-mono text-[8px] tracking-[0.18em] text-[#7AA7FF] uppercase">
                    SUBJECT B
                  </span>
                  <span className="block font-editorial text-sm font-medium text-[#F5F5F2]">
                    {hasRight ? orUnentered(partner?.name) : '미입력'}
                  </span>
                </div>
                <FaceCutThumb
                  assetId={faceB}
                  alt={partner?.name || '캐릭터 B'}
                  sizeClass="w-11 h-11 sm:w-13 sm:h-13"
                  accent="#7AA7FF"
                  fallbackChar="B"
                />
              </div>
            </div>

            {/* Row 2: One-Line Relation Note, Concise Pair Intro, Keywords */}
            <div className="relative z-10 mt-2.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-start pt-2 border-t border-[#4680FF]/24 text-[11px]">
              {/* One-line relation */}
              <div className="md:col-span-4 space-y-0.5 min-w-0">
                <span className="block font-mono text-[8px] tracking-[0.2em] text-[#4680FF] uppercase">
                  RELATION / 관계 한 줄
                </span>
                <p className="font-editorial italic text-[13px] text-[#F5F5F2] leading-snug truncate">
                  {activeProfile.relationNote?.trim()
                    ? `“${activeProfile.relationNote.trim()}”`
                    : partner?.relationNote?.trim()
                      ? `“${partner.relationNote.trim()}”`
                      : '미입력'}
                </p>
                {partner?.relationNote?.trim() && activeProfile.relationNote?.trim() && (
                  <p className="font-editorial italic text-[11px] text-[#DCEBFF]/70 truncate">
                    ↳ “{partner.relationNote.trim()}”
                  </p>
                )}
              </div>

              {/* Short pair intro */}
              <div className="md:col-span-5 space-y-0.5 min-w-0">
                <span className="block font-mono text-[8px] tracking-[0.2em] text-[#4680FF] uppercase">
                  PAIR INTRO / 페어 소개
                </span>
                <p className="text-[11px] leading-relaxed text-[#DCEBFF]/88 line-clamp-3">
                  {activeProfile.bio?.trim()
                    ? activeProfile.bio.trim()
                    : partner?.bio?.trim()
                      ? partner.bio.trim()
                      : '미입력'}
                </p>
              </div>

              {/* Keywords + Linked Series */}
              <div className="md:col-span-3 space-y-1 min-w-0">
                <span className="block font-mono text-[8px] tracking-[0.2em] text-[#4680FF] uppercase">
                  KEYWORDS / 키워드
                </span>
                {pairKeywords.length > 0 || linkedSeries.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {pairKeywords.slice(0, 6).map((kw, i) => (
                      <span
                        key={`${kw}-${i}`}
                        className="text-[10px] px-1.5 py-0.5 border border-[#4680FF]/40 bg-[#0F1626] text-[#DCEBFF]"
                      >
                        #{kw}
                      </span>
                    ))}
                    {linkedSeries.slice(0, 2).map((ser) => (
                      <button
                        key={ser.id}
                        type="button"
                        onClick={() => onOpenSeriesById(ser.id)}
                        className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 bg-[#4680FF] text-[#F5F5F2] hover:bg-[#3369E6] transition-colors cursor-pointer"
                      >
                        <BookOpen className="w-2.5 h-2.5" />
                        <span className="truncate max-w-[90px]">{ser.title}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="text-[11px] text-[#B8C2CC]/55">미입력</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Floating Edit Drawer (Preserves 100% of existing editable fields, quotes, series links) */}
        {editMode && (
          <div
            role="dialog"
            aria-label="도시에 편집"
            className="fixed inset-x-0 bottom-0 z-50 max-h-[68vh] overflow-y-auto char-col-scroll bg-[#0B0B0D]/98 border-t-2 border-[#4680FF] px-4 sm:px-8 py-5 shadow-[0_-24px_60px_rgba(0,0,0,0.82)]"
          >
            <div className="max-w-[1440px] mx-auto space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F5F5F2]/14">
                <div>
                  <span className="font-mono text-[9px] tracking-[0.22em] text-[#4680FF] uppercase">
                    EDIT DOSSIER · {activeProfile.code}
                  </span>
                  <h3 className="font-editorial text-xl font-medium text-[#F5F5F2]">
                    캐릭터 · 페어 설정 편집
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditMode(false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#4680FF] text-[#F5F5F2] text-xs font-semibold cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  편집 완료
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Character A Form */}
                <div className="space-y-3 border border-[#F5F5F2]/14 bg-[#10141D] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] tracking-[0.18em] text-[#4680FF] uppercase">
                      SUBJECT A (LEFT)
                    </span>
                    <div className="flex items-center gap-1.5">
                      {ACCENT_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => updateCurrent({ accentColor: hex })}
                          aria-label={`강조색 ${hex}`}
                          className={`w-4 h-4 rounded-full cursor-pointer border ${
                            activeProfile.accentColor === hex
                              ? 'border-white scale-110'
                              : 'border-transparent'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      <input
                        type="color"
                        value={activeProfile.accentColor || '#4680FF'}
                        onChange={(e) =>
                          updateCurrent({ accentColor: e.target.value })
                        }
                        className="w-5 h-4 bg-transparent border border-[#F5F5F2]/25 cursor-pointer"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={activeProfile.name}
                      onChange={(e) => updateCurrent({ name: e.target.value })}
                      placeholder="이름"
                      className="char-input-dark px-3 py-1.5 text-sm font-editorial"
                    />
                    <input
                      type="text"
                      value={activeProfile.engName}
                      onChange={(e) => updateCurrent({ engName: e.target.value })}
                      placeholder="영문 배경 타이포"
                      className="char-input-dark px-3 py-1.5 text-xs uppercase tracking-wider"
                    />
                    <input
                      type="text"
                      value={activeProfile.age}
                      onChange={(e) => updateCurrent({ age: e.target.value })}
                      placeholder="나이"
                      className="char-input-dark px-3 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={activeProfile.personality}
                      onChange={(e) =>
                        updateCurrent({ personality: e.target.value })
                      }
                      placeholder="성격"
                      className="char-input-dark px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={activeProfile.role}
                      onChange={(e) => updateCurrent({ role: e.target.value })}
                      placeholder="역할 / 키워드"
                      className="char-input-dark px-3 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={activeProfile.pairLabel}
                      onChange={(e) =>
                        updateCurrent({ pairLabel: e.target.value })
                      }
                      placeholder="페어명"
                      className="char-input-dark px-3 py-1.5 text-xs"
                    />
                  </div>
                  <textarea
                    rows={3}
                    value={activeProfile.bio}
                    onChange={(e) => updateCurrent({ bio: e.target.value })}
                    placeholder="소개 / 페어 소개"
                    className="w-full char-input-dark p-2.5 text-xs leading-relaxed"
                  />
                  <input
                    type="text"
                    value={activeProfile.relationNote}
                    onChange={(e) =>
                      updateCurrent({ relationNote: e.target.value })
                    }
                    placeholder="상대를 향한 관계 한 줄 서술"
                    className="w-full char-input-dark px-3 py-1.5 text-xs"
                  />
                  <div className="space-y-1">
                    <input
                      type="text"
                      value={safeTags.join(', ')}
                      onChange={(e) =>
                        updateCurrent({
                          tags: e.target.value
                            .split(',')
                            .map((t) => t.trim())
                            .filter(Boolean),
                        })
                      }
                      placeholder="태그 (쉼표 구분 · 예: 눈:#4680FF, 머리:#0B0B0D, 냉정함)"
                      className="w-full char-input-dark px-3 py-1.5 text-xs"
                    />
                    <p className="text-[10px] text-[#B8C2CC]/65">
                      눈/머리 색상 스와치를 표시하려면 태그에 <code className="text-[#4680FF]">눈:#색상코드</code>, <code className="text-[#4680FF]">머리:#색상코드</code> 형식으로 입력하세요.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#F5F5F2]/12">
                    <div className="space-y-1">
                      <span className="block font-mono text-[9px] tracking-[0.14em] text-[#B8C2CC]">
                        A 얼굴/대표 이미지
                      </span>
                      <ImageSlot
                        value={asSlot(
                          activeProfile.artworkAssetId,
                          activeProfile.name || '캐릭터 A 얼굴',
                          activeProfile.artworkCrop
                        )}
                        alt="캐릭터 A 대표 이미지"
                        objectFit="cover"
                        compactControls
                        controlsAlwaysVisible
                        defaultPosition={{ x: 50, y: 18 }}
                        emptyLabel="얼굴 업로드"
                        onChange={(next) =>
                          updateCurrent({
                            artworkAssetId: next?.assetId ?? null,
                            artworkCrop: next?.crop,
                          })
                        }
                        className="w-full h-24"
                      />
                    </div>
                    <div className="space-y-1">
                      <span className="block font-mono text-[9px] tracking-[0.14em] text-[#B8C2CC]">
                        A 전신 투명 PNG
                      </span>
                      <ImageSlot
                        value={asSlot(
                          activeProfile.fullBodyAssetId,
                          activeProfile.name || '캐릭터 A 전신',
                          activeProfile.fullBodyCrop
                        )}
                        alt="캐릭터 A 전신"
                        objectFit="contain"
                        compactControls
                        controlsAlwaysVisible
                        defaultPosition={{ x: 50, y: 100 }}
                        emptyLabel="전신 업로드"
                        onChange={(next) =>
                          updateCurrent({
                            fullBodyAssetId: next?.assetId ?? null,
                            fullBodyCrop: next?.crop,
                          })
                        }
                        className="w-full h-24 bg-[#0B0B0D]"
                      />
                    </div>
                  </div>
                </div>

                {/* Character B Form */}
                <div className="space-y-3 border border-[#F5F5F2]/14 bg-[#10141D] p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] tracking-[0.18em] text-[#7AA7FF] uppercase">
                      SUBJECT B (RIGHT)
                    </span>
                    <button
                      type="button"
                      onClick={handleTogglePartner}
                      className="text-[10px] px-2 py-0.5 border border-[#F5F5F2]/24 text-[#B8C2CC] hover:text-white cursor-pointer"
                    >
                      {hasRight ? '우측 슬롯 숨기기' : '상대 추가'}
                    </button>
                  </div>

                  {hasRight && partner ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={partner.name}
                          onChange={(e) =>
                            updatePartner({ name: e.target.value })
                          }
                          placeholder="상대 캐릭터 이름"
                          className="sm:col-span-2 char-input-dark px-3 py-1.5 text-sm font-editorial"
                        />
                        <input
                          type="text"
                          value={partner.age}
                          onChange={(e) =>
                            updatePartner({ age: e.target.value })
                          }
                          placeholder="나이"
                          className="char-input-dark px-3 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          value={partner.personality}
                          onChange={(e) =>
                            updatePartner({ personality: e.target.value })
                          }
                          placeholder="성격"
                          className="char-input-dark px-3 py-1.5 text-xs"
                        />
                      </div>
                      <input
                        type="text"
                        value={partner.role}
                        onChange={(e) =>
                          updatePartner({ role: e.target.value })
                        }
                        placeholder="역할 / 키워드"
                        className="w-full char-input-dark px-3 py-1.5 text-xs"
                      />
                      <textarea
                        rows={3}
                        value={partner.bio}
                        onChange={(e) => updatePartner({ bio: e.target.value })}
                        placeholder="소개"
                        className="w-full char-input-dark p-2.5 text-xs leading-relaxed"
                      />
                      <input
                        type="text"
                        value={partner.relationNote}
                        onChange={(e) =>
                          updatePartner({ relationNote: e.target.value })
                        }
                        placeholder="상대를 향한 관계 한 줄 서술"
                        className="w-full char-input-dark px-3 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={partnerTags.join(', ')}
                        onChange={(e) =>
                          updatePartner({
                            tags: e.target.value
                              .split(',')
                              .map((t) => t.trim())
                              .filter(Boolean),
                          })
                        }
                        placeholder="태그 (쉼표 구분 · 눈:#색상코드, 머리:#색상코드 가능)"
                        className="w-full char-input-dark px-3 py-1.5 text-xs"
                      />
                      <div className="space-y-1 pt-2 border-t border-[#F5F5F2]/12">
                        <span className="block font-mono text-[9px] tracking-[0.14em] text-[#B8C2CC]">
                          B 전신 투명 PNG
                        </span>
                        <ImageSlot
                          value={asSlot(
                            partner.fullBodyAssetId,
                            partner.name || '캐릭터 B 전신',
                            partner.fullBodyCrop
                          )}
                          alt="캐릭터 B 전신"
                          objectFit="contain"
                          compactControls
                          controlsAlwaysVisible
                          defaultPosition={{ x: 50, y: 100 }}
                          emptyLabel="전신 업로드"
                          onChange={(next) =>
                            updatePartner({
                              fullBodyAssetId: next?.assetId ?? null,
                              fullBodyCrop: next?.crop,
                            })
                          }
                          className="w-full h-24 bg-[#0B0B0D]"
                        />
                      </div>
                    </>
                  ) : (
                    <div className="py-12 text-center text-xs text-[#B8C2CC]/70">
                      상대 캐릭터가 숨겨져 있습니다. 우측 상단 버튼으로 추가할 수 있습니다.
                    </div>
                  )}
                </div>

                {/* Quotes Editor */}
                <div className="space-y-3 border border-[#F5F5F2]/14 bg-[#10141D] p-4">
                  <div className="flex items-center gap-2">
                    <Quote className="w-3.5 h-3.5 text-[#4680FF]" />
                    <span className="font-mono text-[10px] tracking-[0.18em] text-[#4680FF] uppercase">
                      QUOTES / 대사 메모
                    </span>
                  </div>
                  <ul className="space-y-1.5">
                    {safeQuotes.map((q, idx) => (
                      <li
                        key={`${q}-${idx}`}
                        className="flex items-start justify-between gap-2 text-xs font-editorial italic border-l-2 border-[#4680FF] pl-2.5 py-0.5 text-[#F5F5F2]/90"
                      >
                        <span>“{q}”</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateCurrent({
                              quotes: safeQuotes.filter((_, i) => i !== idx),
                            })
                          }
                          aria-label="대사 삭제"
                          className="text-[#B8C2CC] hover:text-[#F87171] cursor-pointer shrink-0"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </li>
                    ))}
                    {safeQuotes.length === 0 && (
                      <li className="text-[11px] text-[#B8C2CC]/60">미입력</li>
                    )}
                  </ul>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newQuote}
                      onChange={(e) => setNewQuote(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddQuote();
                      }}
                      placeholder="새 대사 추가…"
                      className="flex-1 char-input-dark px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddQuote}
                      className="px-3 py-1.5 bg-[#4680FF] text-[#F5F5F2] text-xs font-semibold cursor-pointer"
                    >
                      추가
                    </button>
                  </div>
                </div>

                {/* Linked Series Selector */}
                <div className="space-y-3 border border-[#F5F5F2]/14 bg-[#10141D] p-4">
                  <span className="block font-mono text-[10px] tracking-[0.18em] text-[#4680FF] uppercase">
                    LINKED SERIES / 연결 작품
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {series.length > 0 ? (
                      series.map((ser) => {
                        const linked = safeLinkedIds.includes(ser.id);
                        return (
                          <button
                            key={ser.id}
                            type="button"
                            onClick={() => toggleSeriesLink(ser.id)}
                            className={`text-[11px] px-2.5 py-1 border transition-colors cursor-pointer ${
                              linked
                                ? 'bg-[#4680FF] border-[#4680FF] text-[#F5F5F2]'
                                : 'border-[#F5F5F2]/24 text-[#B8C2CC] hover:text-white'
                            }`}
                          >
                            {ser.title}
                          </button>
                        );
                      })
                    ) : (
                      <span className="text-[11px] text-[#B8C2CC]/60">
                        등록된 로그 작품이 없습니다.
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Floating Gallery Drawer (Preserves multi-upload, drag/drop, caption, delete) */}
        {galleryOpen && (
          <div
            role="dialog"
            aria-label="캐릭터 갤러리"
            className="fixed inset-x-0 bottom-0 z-50 max-h-[68vh] overflow-y-auto char-col-scroll bg-[#0B0B0D]/98 border-t-2 border-[#4680FF] px-4 sm:px-8 py-5 shadow-[0_-24px_60px_rgba(0,0,0,0.82)]"
          >
            <div className="max-w-[1440px] mx-auto space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F5F5F2]/14">
                <div>
                  <span className="font-mono text-[9px] tracking-[0.22em] text-[#4680FF] uppercase">
                    GALLERY · {activeProfile.code}
                  </span>
                  <h3 className="font-editorial text-xl font-medium text-[#F5F5F2]">
                    추가 일러스트 · 기록 ({safeGallery.length})
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#4680FF] text-[#F5F5F2] text-xs font-semibold cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>삽화 추가</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setGalleryOpen(false)}
                    className="p-1.5 text-[#B8C2CC] hover:text-white cursor-pointer"
                    aria-label="닫기"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <input
                    ref={galleryInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const files = Array.from(e.target.files ?? []);
                      if (files.length > 0) handleGalleryUpload(files);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>

              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const files = extractAssetIdsFromFileOrEvent(e.dataTransfer);
                  if (files.length > 0) handleGalleryUpload(files);
                }}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
              >
                {safeGallery.length === 0 ? (
                  <div className="sm:col-span-2 lg:col-span-4 border border-dashed border-[#F5F5F2]/24 py-10 text-center text-xs text-[#B8C2CC]">
                    이미지를 이곳에 드래그하거나 ‘삽화 추가’ 버튼으로 업로드하세요.
                  </div>
                ) : (
                  safeGallery.map((item) => (
                    <div
                      key={item.id}
                      className="border border-[#F5F5F2]/16 bg-[#10141D] p-2 space-y-2"
                    >
                      <ImageSlot
                        value={item.image}
                        alt={item.caption}
                        compactControls
                        onChange={(next) => {
                          if (!next) {
                            handleRemoveGalleryItem(item);
                            return;
                          }
                          updateCurrent({
                            gallery: safeGallery.map((g) =>
                              g.id === item.id
                                ? { ...g, image: next, assetId: next.assetId }
                                : g
                            ),
                          });
                        }}
                        className="w-full aspect-[4/3]"
                      />
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={item.caption}
                          onChange={(e) =>
                            updateCurrent({
                              gallery: safeGallery.map((g) =>
                                g.id === item.id
                                  ? { ...g, caption: e.target.value }
                                  : g
                              ),
                            })
                          }
                          placeholder="캡션"
                          className="flex-1 bg-transparent border-b border-transparent focus:border-[#4680FF] text-xs text-[#F5F5F2] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveGalleryItem(item)}
                          className="p-1 text-[#B8C2CC] hover:text-[#F87171] cursor-pointer"
                          aria-label="삽화 삭제"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
