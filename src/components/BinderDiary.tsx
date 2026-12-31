import React, { useMemo, useRef, useState } from 'react';
import { BookOpen, Plus } from 'lucide-react';
import { SeriesVolume } from '../types';
import { cropToStyle, useResolvedImageUrl } from './ImageSlot';
import archivalPaperGrain from '../assets/images/archival_paper_grain_1798547951647.jpg';
import nauticalChartClean from '../assets/images/nautical_chart_clean.jpg';

interface BinderDiaryProps {
  series: SeriesVolume[];
  activeIndex: number;
  onChangeActive: (index: number) => void;
  onOpenSeries: (index: number, origin?: { x: number; y: number }) => void;
  onUpdateSeries: (next: SeriesVolume) => void;
  onAddSeries: () => void;
  canEdit?: boolean;
}

interface FolderTheme {
  bg: string;
  ink: string;
  muted: string;
  accent: string;
  tabBg: string;
  tabInk: string;
  grainBlend: 'multiply' | 'soft-light';
  grainOpacity: string;
  border: string;
  styleVariant: 'paper-type' | 'halftone' | 'cobalt-poster' | 'slate-frame' | 'dark-arch' | 'mist-grid';
}

/**
 * Refined matte deep-sea editorial book cover palette matching the archive mood.
 */
const FOLDER_THEMES: FolderTheme[] = [
  {
    bg: '#ECEAE1',
    ink: '#0B0B0D',
    muted: 'rgba(11, 11, 13, 0.56)',
    accent: '#3B6FE8',
    tabBg: '#E1DFD4',
    tabInk: '#0B0B0D',
    grainBlend: 'multiply',
    grainOpacity: 'opacity-48',
    border: 'rgba(11, 11, 13, 0.14)',
    styleVariant: 'paper-type',
  },
  {
    bg: '#D3DEEC',
    ink: '#0B0B0D',
    muted: 'rgba(11, 11, 13, 0.58)',
    accent: '#2857C9',
    tabBg: '#C4D2E4',
    tabInk: '#0B0B0D',
    grainBlend: 'multiply',
    grainOpacity: 'opacity-42',
    border: 'rgba(11, 11, 13, 0.14)',
    styleVariant: 'halftone',
  },
  {
    bg: '#2F5EC9',
    ink: '#F5F5F2',
    muted: 'rgba(245, 245, 242, 0.78)',
    accent: '#DCE8FF',
    tabBg: '#2C5CD1',
    tabInk: '#F5F5F2',
    grainBlend: 'soft-light',
    grainOpacity: 'opacity-28',
    border: 'rgba(255, 255, 255, 0.14)',
    styleVariant: 'cobalt-poster',
  },
  {
    bg: '#111D34',
    ink: '#F5F5F2',
    muted: 'rgba(245, 245, 242, 0.66)',
    accent: '#7AA7FF',
    tabBg: '#0C1628',
    tabInk: '#F5F5F2',
    grainBlend: 'soft-light',
    grainOpacity: 'opacity-26',
    border: 'rgba(245, 245, 242, 0.14)',
    styleVariant: 'dark-arch',
  },
  {
    bg: '#485E75',
    ink: '#F5F5F2',
    muted: 'rgba(245, 245, 242, 0.74)',
    accent: '#DCE8FF',
    tabBg: '#41566C',
    tabInk: '#F5F5F2',
    grainBlend: 'soft-light',
    grainOpacity: 'opacity-30',
    border: 'rgba(255, 255, 255, 0.14)',
    styleVariant: 'slate-frame',
  },
  {
    bg: '#14171E',
    ink: '#F5F5F2',
    muted: 'rgba(245, 245, 242, 0.6)',
    accent: '#7AA7FF',
    tabBg: '#0B0C0F',
    tabInk: '#F5F5F2',
    grainBlend: 'soft-light',
    grainOpacity: 'opacity-24',
    border: 'rgba(245, 245, 242, 0.14)',
    styleVariant: 'mist-grid',
  },
];

/** Subtle minimalist 4-point mark for typographic book covers without uploaded art */
const FolderStarMark: React.FC<{ color: string; className?: string }> = ({
  color,
  className = '',
}) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 28 28"
    fill={color}
    className={`pointer-events-none select-none ${className}`}
  >
    <path d="M14 0 L16.3 11.7 L28 14 L16.3 16.3 L14 28 L11.7 16.3 L0 14 L11.7 11.7 Z" />
  </svg>
);

const BookCoverCard: React.FC<{
  series: SeriesVolume;
  index: number;
  theme: FolderTheme;
  isActive: boolean;
  isHovered: boolean;
  compact?: boolean;
  onSelect: () => void;
  onOpen: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onHoverChange?: (hovered: boolean) => void;
  onArrowNav?: (dir: -1 | 1) => void;
  btnRef?: (el: HTMLButtonElement | null) => void;
}> = ({
  series,
  index,
  theme,
  isActive,
  isHovered,
  compact = false,
  onSelect,
  onOpen,
  onHoverChange,
  onArrowNav,
  btnRef,
}) => {
  const coverUrl = useResolvedImageUrl(series.cover, { variant: 'thumb' });
  const fileNo = String(index + 1).padStart(2, '0');
  const displayCode = series.code?.trim() || `VOL. ${fileNo}`;
  const displayGlyph = (series.title || displayCode).slice(0, 1).toUpperCase();

  return (
    <div
      className={`ridi-book-stage relative shrink-0 flex flex-col ${
        compact ? 'w-full' : 'w-[178px] sm:w-[192px] xl:w-[214px]'
      }`}
      style={{ zIndex: isHovered ? 40 : isActive ? 20 : 10 + index }}
    >
      <button
        ref={btnRef}
        type="button"
        onClick={(e) => {
          onSelect();
          onOpen(e);
        }}
        onMouseEnter={() => onHoverChange?.(true)}
        onMouseLeave={() => onHoverChange?.(false)}
        onFocus={() => {
          onSelect();
          onHoverChange?.(true);
        }}
        onBlur={() => onHoverChange?.(false)}
        onKeyDown={(e) => {
          if (!onArrowNav) return;
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            onArrowNav(1);
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            onArrowNav(-1);
          }
        }}
        aria-label={`${displayCode} ${series.title} 열기 (로그 ${series.logs.length}편)`}
        className="ridi-book-trigger group flex flex-col w-full text-left cursor-pointer focus:outline-none select-none"
      >
        {/* ===== Semi-3D (2.5D) E-Book Cover (aspect 1 / 1.45) ===== */}
        <div className="relative w-full aspect-[1/1.45]">
          <div
            data-hovered={isHovered ? 'true' : 'false'}
            className={`ridi-book-cover w-full h-full overflow-hidden ${
              isActive && !isHovered ? 'ring-1 ring-[#7AA7FF]/45 ring-offset-0' : ''
            }`}
            style={{
              backgroundColor: theme.bg,
              color: theme.ink,
              border: `1px solid ${theme.border}`,
            }}
          >
            {/* Full-bleed Book Cover Art when uploaded */}
            {coverUrl ? (
              <>
                <img
                  src={coverUrl}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  style={cropToStyle(series.cover?.crop)}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
                {/* Very subtle bottom vignette solely for grounded edge depth */}
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[28%] pointer-events-none"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(11,11,13,0) 0%, rgba(11,11,13,0.42) 100%)',
                  }}
                />
                {/* Minimal bottom-left volume stamp on photo cover */}
                <div className="absolute bottom-2.5 left-3.5 right-3 z-20 flex items-center justify-between font-mono text-[8.5px] tracking-[0.14em] text-[#F5F5F2]/90 drop-shadow-[0_1px_3px_rgba(0,0,0,0.75)]">
                  <span className="truncate">{displayCode}</span>
                  {series.year && <span className="opacity-80">{series.year}</span>}
                </div>
              </>
            ) : (
              /* Clean Typographic Art-Book Cover when no image is uploaded */
              <>
                <img
                  src={archivalPaperGrain}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className={`absolute inset-0 w-full h-full object-cover pointer-events-none select-none ${theme.grainOpacity}`}
                  style={{ mixBlendMode: theme.grainBlend }}
                />

                {(theme.styleVariant === 'cobalt-poster' || theme.styleVariant === 'mist-grid') && (
                  <img
                    src={nauticalChartClean}
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="absolute -bottom-6 -right-8 w-[128%] h-auto object-cover opacity-[0.15] rotate-[5deg] pointer-events-none select-none"
                    style={{ mixBlendMode: 'screen' }}
                  />
                )}

                {/* Subtle giant serif background monogram */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute -bottom-5 -right-2 font-editorial font-bold leading-none"
                  style={{
                    fontSize: 'clamp(5.2rem, 8vw, 7.6rem)',
                    color: theme.ink,
                    opacity: 0.08,
                  }}
                >
                  {displayGlyph}
                </span>

                {/* Thin editorial inset border */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[12px] left-[16px] border"
                  style={{ borderColor: theme.accent, opacity: 0.34 }}
                />

                {/* Balanced calm book-cover typography */}
                <div className="relative z-10 h-full flex flex-col justify-between p-5 pl-6">
                  <div className="flex items-center justify-between gap-2 font-mono text-[8.5px] tracking-[0.16em] opacity-75 tabular-nums">
                    <span className="truncate font-semibold">{displayCode}</span>
                    {series.year && <span>{series.year}</span>}
                  </div>

                  <div className="my-auto space-y-2.5 min-w-0">
                    <FolderStarMark
                      color={theme.accent}
                      className="w-3.5 h-3.5 opacity-85"
                    />
                    <h3 className="font-editorial text-[19px] xl:text-[22px] leading-[1.18] font-semibold line-clamp-3 break-keep">
                      {series.title}
                    </h3>
                    {series.subtitle && (
                      <p
                        className="text-[10.5px] leading-[1.45] line-clamp-2 break-words"
                        style={{ color: theme.muted }}
                      >
                        {series.subtitle}
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t flex items-center justify-between gap-2 font-mono text-[8.5px] tracking-[0.12em]" style={{ borderColor: theme.border }}>
                    <span className="truncate opacity-78">{series.author || 'ARCHIVE'}</span>
                    <span className="opacity-70 tabular-nums">
                      {String(series.logs.length).padStart(2, '0')}
                    </span>
                  </div>
                </div>
              </>
            )}

            {/* Bound Left Spine Darkening + 1px Crease Highlight */}
            <div aria-hidden="true" className="ridi-book-spine absolute inset-0 pointer-events-none z-20" />

            {/* Subtle Semi-Gloss Cover Light Sheen */}
            <div aria-hidden="true" className="ridi-book-gloss absolute inset-0 pointer-events-none z-20" />
          </div>

          {/* Ground contact shadow directly beneath the book on the shelf */}
          <div
            aria-hidden="true"
            className="ridi-book-shadow pointer-events-none absolute -bottom-2.5 inset-x-1 h-4 z-0"
          />
        </div>

        {/* ===== Clean Quiet Metadata Label Below the Shelf Line (never clutters the cover) ===== */}
        <div className="mt-7 h-[40px] px-0.5 space-y-0.5 min-w-0">
          <h3 className="text-[13px] font-semibold text-[#F5F5F2] leading-[1.35] line-clamp-1 group-hover:text-[#9FC0FF] transition-colors">
            {series.title}
          </h3>
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] tracking-[0.06em] text-[#B8C4D8]/75 tabular-nums">
            <span className="truncate">
              {displayCode}
              {series.author ? ` · ${series.author}` : ''}
            </span>
            <span className="shrink-0 group-hover:text-[#7AA7FF] transition-colors">
              {isHovered ? 'OPEN →' : `${series.logs.length}편`}
            </span>
          </div>
        </div>
      </button>
    </div>
  );
};

export const BinderDiary: React.FC<BinderDiaryProps> = ({
  series,
  activeIndex,
  onChangeActive,
  onOpenSeries,
  onAddSeries,
  canEdit = false,
}) => {
  const safeIndex =
    series.length > 0 ? Math.max(0, Math.min(activeIndex, series.length - 1)) : 0;

  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const folderRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const totalLogCount = useMemo(
    () => series.reduce((sum, s) => sum + s.logs.length, 0),
    [series]
  );

  const openFromEvent = (idx: number, e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    onOpenSeries(idx, {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    });
  };

  const handleArrowNav = (currentIdx: number, dir: -1 | 1) => {
    if (series.length <= 1) return;
    const nextIdx = (currentIdx + dir + series.length) % series.length;
    onChangeActive(nextIdx);
    const el = folderRefs.current[nextIdx];
    el?.focus();
    el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  };

  return (
    <section
      aria-label="로그 아카이브 전자책 책장"
      className="archive-rack-bg relative w-full min-h-[calc(100vh-7.5rem)] lg:h-[calc(100vh-7.5rem)] flex flex-col overflow-hidden"
    >
      {series.length === 0 ? (
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#ECEAE1] text-[#0B0B0D] p-8 sm:p-10 text-center space-y-4 border-t-4 border-[#4680FF] shadow-[0_24px_60px_rgba(0,0,0,0.5)]">
            <BookOpen className="w-7 h-7 mx-auto text-[#4680FF]" />
            <h2 className="font-editorial text-2xl font-semibold">아직 보관된 파일이 없습니다</h2>
            <p className="text-xs leading-relaxed text-[#0B0B0D]/68">
              새 파일을 추가하면 전자책 표지와 로그가 이 책장에 순서대로 꽂힙니다.
            </p>
            {canEdit && (
              <button
                type="button"
                onClick={onAddSeries}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#4680FF] text-[#F5F5F2] text-xs font-bold hover:bg-[#3168E3] cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>첫 파일 추가</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* ===== DESKTOP: Left LOG ARCHIVE Title Rail + RIDI-Style Semi-3D Horizontal Bookshelf ===== */}
          <div className="hidden lg:flex flex-1 min-h-0 w-full overflow-hidden">
            {/* Leftmost Heavy-Stock Rail: Vertical "LOG ARCHIVE" & "+ 새 파일" (kept in original position) */}
            <aside
              className="relative shrink-0 w-[114px] xl:w-[132px] h-full bg-[#ECEAE1] text-[#0B0B0D] flex flex-col justify-between items-center py-6 px-2.5 z-30 shadow-[14px_0_32px_rgba(0,0,0,0.48)] border-r-[2px] border-[#3B6FE8]/85"
              aria-label="로그 아카이브 책등"
            >
              <img
                src={archivalPaperGrain}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-52 pointer-events-none select-none"
                style={{ mixBlendMode: 'multiply' }}
              />

              <div className="relative z-10 w-full flex flex-col items-center gap-1 font-mono text-[9px] tracking-[0.18em] text-[#2857C9] font-bold">
                <span>SHELF</span>
                <span className="text-[#0B0B0D]/55 tabular-nums">
                  {String(series.length).padStart(2, '0')} · {String(totalLogCount).padStart(2, '0')}
                </span>
              </div>

              <div className="relative z-10 flex items-center gap-2">
                <h1 className="font-poster [writing-mode:vertical-rl] text-[46px] xl:text-[56px] leading-none tracking-[0.04em] text-[#0B0B0D] select-none">
                  LOG ARCHIVE
                </h1>
                <span className="[writing-mode:vertical-rl] font-mono text-[8.5px] tracking-[0.14em] text-[#0B0B0D]/52 hidden xl:inline">
                  Collected Logs · Editions
                </span>
              </div>

              <div className="relative z-10 w-full space-y-2.5">
                <div aria-hidden="true" className="flex items-stretch justify-center h-3 gap-[1.5px] opacity-38">
                  {[2, 1, 2, 1, 3, 1, 2, 1, 3, 1, 2].map((w, i) => (
                    <span key={i} className="block h-full bg-[#0B0B0D]" style={{ width: `${w}px` }} />
                  ))}
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={onAddSeries}
                    className="inline-flex items-center justify-center gap-1 w-full py-2 bg-[#0B0B0D] text-[#F5F5F2] text-[10.5px] font-bold hover:bg-[#3B6FE8] cursor-pointer transition-colors"
                    title="새 작품 파일 추가"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>새 파일</span>
                  </button>
                )}
              </div>
            </aside>

            {/* Right Bookshelf Stage: Soft Horizontal Shelf with Resting 2.5D E-Book Covers */}
            <div className="folder-rack-scroll relative flex-1 min-w-0 h-full overflow-x-auto overflow-y-hidden flex flex-col justify-center">
              <div className="relative w-max min-w-full px-10 xl:px-14 pt-8 pb-4">
                {/* Books row */}
                <div className="relative z-10 flex items-end gap-8 xl:gap-11">
                  {series.map((item, idx) => (
                    <BookCoverCard
                      key={item.id}
                      series={item}
                      index={idx}
                      theme={FOLDER_THEMES[idx % FOLDER_THEMES.length]}
                      isActive={idx === safeIndex}
                      isHovered={hoveredIdx === idx}
                      onSelect={() => onChangeActive(idx)}
                      onOpen={(e) => openFromEvent(idx, e)}
                      onHoverChange={(h) => setHoveredIdx(h ? idx : null)}
                      onArrowNav={(dir) => handleArrowNav(idx, dir)}
                      btnRef={(el) => {
                        folderRefs.current[idx] = el;
                      }}
                    />
                  ))}

                  {/* Trailing subtle "Add New Book" placeholder matching 2:3 book ratio */}
                  {canEdit && (
                    <div className="shrink-0 w-[166px] sm:w-[178px] xl:w-[196px] flex flex-col self-start">
                      <button
                        type="button"
                        onClick={onAddSeries}
                        aria-label="새 파일 추가"
                        className="w-full aspect-[1/1.45] rounded-r-[5px] rounded-l-[2px] border border-dashed border-[#F5F5F2]/24 text-[#F5F5F2]/58 hover:border-[#7AA7FF] hover:text-[#9FC0FF] hover:bg-[#4680FF]/8 flex flex-col items-center justify-center gap-2.5 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4680FF]"
                      >
                        <Plus className="w-5 h-5" />
                        <span className="font-mono text-[10px] tracking-[0.18em]">
                          새 파일 추가
                        </span>
                      </button>
                      <span className="mt-7 block h-[40px]" aria-hidden="true" />
                    </div>
                  )}
                </div>

                {/* Subtle Matte Wooden/Slate Bookshelf Ledge aligned right beneath book bottoms */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-6 right-6 xl:left-8 xl:right-8 bottom-[68px] z-0 h-[16px] rounded-[2px] ridi-shelf-ledge"
                />
              </div>
            </div>
          </div>

          {/* ===== MOBILE: Clean 2-Column RIDI-Style E-Book Bookshelf Grid ===== */}
          <div className="flex lg:hidden flex-col w-full px-4 pt-5 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between gap-3 pb-4 mb-6 border-b border-[#F5F5F2]/16">
              <div>
                <h1 className="font-poster text-2xl tracking-[0.06em] text-[#F5F5F2] leading-none">
                  LOG ARCHIVE
                </h1>
                <p className="font-mono text-[10px] tracking-[0.16em] text-[#7AA7FF] mt-1 tabular-nums">
                  BOOKS {series.length} · LOGS {totalLogCount}
                </p>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={onAddSeries}
                  className="inline-flex items-center justify-center gap-1 min-h-[44px] px-3.5 py-2 bg-[#4680FF] text-[#F5F5F2] text-xs font-bold hover:bg-[#3168E3] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>새 파일</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-5 gap-y-9">
              {series.map((item, idx) => (
                <BookCoverCard
                  key={item.id}
                  series={item}
                  index={idx}
                  theme={FOLDER_THEMES[idx % FOLDER_THEMES.length]}
                  isActive={idx === safeIndex}
                  isHovered={false}
                  compact
                  onSelect={() => onChangeActive(idx)}
                  onOpen={(e) => openFromEvent(idx, e)}
                />
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
};
