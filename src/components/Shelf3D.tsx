import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Plus } from 'lucide-react';
import { SeriesVolume } from '../types';
import { cropToStyle, useResolvedImageUrl } from './ImageSlot';

interface ShelfBookProps {
  volume: SeriesVolume;
  index: number;
  offset: number; // relative offset from active (-n .. +n)
  isActive: boolean;
  onSelect: () => void;
  onOpen: (origin: { x: number; y: number }) => void;
}

const PLANET_CROP_URL = '/src/assets/images/riso_planet_crop_1798512038347.jpg';

interface CoverTheme {
  bg: string;
  ink: string;
  subInk: string;
  accent: string;
  hasPlanetCrop: boolean;
  hasWhiteBand: boolean;
}

/* Mix of opaque matte Paper White, Cobalt, and Space Black printed covers */
const COVER_THEMES: CoverTheme[] = [
  { bg: '#F5F5EF', ink: '#0A0F14', subInk: '#3F6FC4', accent: '#A9CF5B', hasPlanetCrop: true, hasWhiteBand: true },
  { bg: '#3F6FC4', ink: '#F5F5EF', subInk: '#A9CF5B', accent: '#F5F5EF', hasPlanetCrop: true, hasWhiteBand: true },
  { bg: '#0A0F14', ink: '#F5F5EF', subInk: '#A9CF5B', accent: '#3F6FC4', hasPlanetCrop: true, hasWhiteBand: false },
  { bg: '#F5F5EF', ink: '#0A0F14', subInk: '#0A0F14', accent: '#3F6FC4', hasPlanetCrop: false, hasWhiteBand: true },
  { bg: '#3F6FC4', ink: '#F5F5EF', subInk: '#F5F5EF', accent: '#A9CF5B', hasPlanetCrop: false, hasWhiteBand: true },
  { bg: '#0A0F14', ink: '#F5F5EF', subInk: '#A9CF5B', accent: '#A9CF5B', hasPlanetCrop: true, hasWhiteBand: true },
];

const ShelfBook: React.FC<ShelfBookProps> = ({
  volume,
  index,
  offset,
  isActive,
  onSelect,
  onOpen,
}) => {
  const coverUrl = useResolvedImageUrl(volume.cover);
  const theme = COVER_THEMES[index % COVER_THEMES.length];
  const cardRef = useRef<HTMLButtonElement>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, lift: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!isActive || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5; // -0.5..0.5
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: -ny * 8.5,
      ry: nx * 11,
      lift: -8,
    });
  };

  const handleMouseEnter = () => {
    if (isActive) {
      setTilt((prev) => ({ ...prev, lift: -8 }));
    }
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, lift: 0 });
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (isActive) {
      const rect = e.currentTarget.getBoundingClientRect();
      onOpen({
        x: Math.round(rect.left + rect.width / 2),
        y: Math.round(rect.top + rect.height / 2),
      });
    } else {
      onSelect();
    }
  };

  // Spatial position for each book: active pulled forward showing its cover tilted -4.5deg,
  // flanking volumes angled showing dark obsidian/midnight-blue clothbound spines.
  const absOff = Math.abs(offset);
  const sign = offset < 0 ? -1 : 1;

  // Hide books far out of view smoothly without breaking endless rotation
  const visible = absOff <= 3;

  const baseX = isActive
    ? 0
    : sign * (175 + (absOff - 1) * 76);

  const baseZ = isActive
    ? 86
    : -35 - (absOff - 1) * 32;

  const baseRotY = isActive
    ? -4.5 + tilt.ry
    : sign > 0
      ? -68
      : 68;

  const baseRotX = isActive ? tilt.rx : 0;
  const baseY = isActive ? -14 + tilt.lift : absOff * 4;

  const scale = isActive ? 1 : Math.max(0.84, 0.96 - absOff * 0.04);

  const width = 236;
  const height = 326;
  const depth = 48;

  return (
    <button
      ref={cardRef}
      type="button"
      onClick={handleClick}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      aria-label={`${volume.code} ${volume.title} — ${isActive ? '상세 로그 열기' : '책 선택'}`}
      style={{
        width: `${width}px`,
        height: `${height}px`,
        left: '50%',
        top: '50%',
        marginLeft: `${-width / 2}px`,
        marginTop: `${-height / 2}px`,
        zIndex: 20 - absOff,
        visibility: visible ? 'visible' : 'hidden',
        transform: `translate3d(${baseX}px, ${baseY}px, ${baseZ}px) rotateX(${baseRotX}deg) rotateY(${baseRotY}deg) scale(${scale})`,
      }}
      className="book-3d absolute focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cobalt)] cursor-pointer"
    >
      {/* Front cover — opaque matte risograph printed edition (white, cobalt, black) */}
      <div
        className="book-face absolute inset-0 overflow-hidden rounded-[2px] flex flex-col justify-between text-left"
        style={{
          transform: `translateZ(${depth / 2}px)`,
          backgroundColor: theme.bg,
          color: theme.ink,
          boxShadow: isActive
            ? '0 26px 52px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(245, 245, 239, 0.35)'
            : '0 18px 36px rgba(0, 0, 0, 0.6)',
        }}
      >
        {coverUrl ? (
          <div className="relative w-full h-full">
            <img
              src={coverUrl}
              alt={volume.title}
              draggable={false}
              referrerPolicy="no-referrer"
              style={cropToStyle(volume.cover.crop)}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 top-0 px-4 pt-3.5 flex items-center justify-between">
              <span className="rounded-full bg-[#F5F5EF] text-[#0A0F14] px-2.5 py-0.5 text-[10px] font-bold tracking-[0.06em]">
                {volume.code}
              </span>
              <span className="w-7 h-7 rounded-full bg-[#F5F5EF] text-[#0A0F14] flex items-center justify-center text-[9px] font-bold tabular-nums">
                {volume.year.slice(-2)}
              </span>
            </div>
            <div className="absolute inset-x-0 bottom-0 bg-[#F5F5EF] text-[#0A0F14] px-4 py-3.5">
              <p className="font-editorial text-[1.15rem] leading-tight font-semibold">
                {volume.title}
              </p>
              <p className="text-[11px] font-semibold tracking-[0.04em] text-[#3F6FC4] mt-1">
                {volume.author} · {volume.logs.length} logs
              </p>
            </div>
          </div>
        ) : (
          /* Opaque matte printed cover with optional circular planet crop & white label band */
          <div className="relative w-full h-full flex flex-col justify-between overflow-hidden">
            {/* Top info bar */}
            <div className="relative z-10 px-4 pt-4 flex items-center justify-between">
              <span
                className="text-[10px] font-bold tracking-[0.1em] uppercase tabular-nums"
                style={{ color: theme.ink }}
              >
                {volume.code}
              </span>
              <span
                className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold tabular-nums"
                style={{
                  backgroundColor: theme.bg === '#F5F5EF' ? '#0A0F14' : '#F5F5EF',
                  color: theme.bg === '#F5F5EF' ? '#F5F5EF' : '#0A0F14',
                }}
              >
                {volume.year.slice(-2)}
              </span>
            </div>

            {/* Optional circular 2-color risograph planet crop */}
            {theme.hasPlanetCrop && (
              <div
                aria-hidden="true"
                className="relative z-0 mx-auto my-auto w-[142px] h-[142px] rounded-full overflow-hidden shrink-0"
                style={{
                  border:
                    theme.bg === '#F5F5EF'
                      ? '1px solid rgba(10, 15, 20, 0.14)'
                      : '1px solid rgba(245, 245, 239, 0.25)',
                }}
              >
                <img
                  src={PLANET_CROP_URL}
                  alt=""
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover scale-[1.18]"
                />
              </div>
            )}

            {/* Printed title area — white label strip or clean matte block */}
            {theme.hasWhiteBand ? (
              <div className="relative z-10 w-full bg-[#F5F5EF] text-[#0A0F14] px-4 py-4 mt-auto">
                {volume.subtitle && (
                  <p className="font-script text-[1.18rem] leading-none text-[#3F6FC4] mb-1 truncate">
                    {volume.subtitle}
                  </p>
                )}
                <h3 className="font-editorial text-[1.32rem] leading-[1.18] font-bold tracking-tight">
                  {volume.title}
                </h3>
                <div className="mt-2.5 flex items-center justify-between text-[10px] font-bold text-[#0A0F14]/70">
                  <span className="truncate max-w-[130px]">{volume.author}</span>
                  <span className="tabular-nums">{volume.logs.length} logs</span>
                </div>
              </div>
            ) : (
              <div className="relative z-10 px-5 pb-5 mt-auto">
                {volume.subtitle && (
                  <p className="font-script text-[1.28rem] leading-none text-[#A9CF5B] mb-1.5 truncate">
                    {volume.subtitle}
                  </p>
                )}
                <h3
                  className="font-editorial text-[1.45rem] leading-[1.15] font-bold tracking-tight"
                  style={{ color: theme.ink }}
                >
                  {volume.title}
                </h3>
                <div className="mt-3 flex items-center justify-between text-[10px] font-bold opacity-80">
                  <span className="truncate max-w-[130px]">{volume.author}</span>
                  <span className="tabular-nums">{volume.logs.length} logs</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Left Spine — opaque matte matching board color */}
      <div
        className="book-face absolute top-0 left-0 h-full rounded-[1px] flex flex-col items-center justify-between py-5 px-1"
        style={{
          width: `${depth}px`,
          backgroundColor: theme.bg,
          color: theme.ink,
          transform: `translateX(${-depth / 2}px) rotateY(-90deg)`,
          boxShadow: 'inset 0 0 0 1px rgba(10, 15, 20, 0.16)',
        }}
      >
        <span className="text-[9px] font-bold tracking-[0.12em] tabular-nums opacity-85">
          {volume.code.replace('VOL. ', '')}
        </span>
        <span className="book-spine-text font-editorial text-xs font-semibold tracking-[0.06em] truncate max-h-[185px]">
          {volume.title}
        </span>
        <span
          className="w-2 h-2 rounded-full"
          style={{ backgroundColor: theme.accent }}
        />
      </div>

      {/* Right Side: Matching Spine (when offset > 0) or Paper White Fore-Edge */}
      <div
        className="book-face absolute top-0 right-0 h-full rounded-[1px] flex flex-col items-center justify-between py-5 px-1"
        style={{
          width: `${depth}px`,
          ...(offset > 0
            ? {
                backgroundColor: theme.bg,
                color: theme.ink,
                boxShadow: 'inset 0 0 0 1px rgba(10, 15, 20, 0.16)',
              }
            : {
                backgroundColor: '#E8E8E0',
                backgroundImage:
                  'repeating-linear-gradient(90deg, #F5F5EF 0px, #F5F5EF 1px, #D4D4CB 1px, #D4D4CB 2px)',
              }),
          transform: `translateX(${depth / 2}px) rotateY(90deg)`,
        }}
      >
        {offset > 0 && (
          <>
            <span className="text-[9px] font-bold tracking-[0.12em] tabular-nums opacity-85">
              {volume.code.replace('VOL. ', '')}
            </span>
            <span className="book-spine-text font-editorial text-xs font-semibold tracking-[0.06em] truncate max-h-[185px]">
              {volume.title}
            </span>
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: theme.accent }}
            />
          </>
        )}
      </div>

      {/* Top edge — matte paper block */}
      <div
        className="book-face absolute top-0 left-0 w-full rounded-[1px]"
        style={{
          height: `${depth}px`,
          backgroundColor: '#E8E8E0',
          borderTop: `2px solid ${theme.bg}`,
          borderBottom: `2px solid ${theme.bg}`,
          transform: `translateY(${-depth / 2}px) rotateX(90deg)`,
        }}
      />

      {/* Bottom edge */}
      <div
        className="book-face absolute bottom-0 left-0 w-full rounded-[1px]"
        style={{
          height: `${depth}px`,
          backgroundColor: '#C5C5BC',
          borderTop: `2px solid ${theme.bg}`,
          borderBottom: `2px solid ${theme.bg}`,
          transform: `translateY(${depth / 2}px) rotateX(-90deg)`,
        }}
      />
    </button>
  );
};

interface Shelf3DProps {
  series: SeriesVolume[];
  activeIndex: number;
  onChangeActive: (index: number) => void;
  onOpenSeries: (index: number, origin?: { x: number; y: number }) => void;
  onAddSeries: () => void;
}

export const Shelf3D: React.FC<Shelf3DProps> = ({
  series,
  activeIndex,
  onChangeActive,
  onOpenSeries,
  onAddSeries,
}) => {
  const safeIndex = series.length > 0 ? ((activeIndex % series.length) + series.length) % series.length : 0;
  const active = series[safeIndex];
  const dragStartX = useRef<number | null>(null);

  const step = (delta: number) => {
    if (series.length === 0) return;
    onChangeActive((safeIndex + delta + series.length) % series.length);
  };

  // Keyboard arrow navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        step(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        step(-1);
      } else if (e.key === 'Enter' && active) {
        onOpenSeries(safeIndex, { x: window.innerWidth / 2, y: window.innerHeight / 2 });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [safeIndex, series.length, active]);

  // Compute shortest circular offset so the shelf wraps endlessly
  const getCircularOffset = (index: number): number => {
    const n = series.length;
    if (n <= 1) return 0;
    let diff = index - safeIndex;
    if (diff > n / 2) diff -= n;
    if (diff < -n / 2) diff += n;
    return diff;
  };

  if (!active) {
    return (
      <div className="py-24 text-center">
        <p className="font-editorial text-2xl mb-4">아직 등록된 작품이 없습니다.</p>
        <button type="button" onClick={onAddSeries} className="lbl lbl-cobalt cursor-pointer py-2 px-4">
          <Plus className="w-3.5 h-3.5" />
          첫 작품 추가하기
        </button>
      </div>
    );
  }

  return (
    <section className="relative w-full">
      {/* 3D Shelf Viewport (Desktop & Tablet) */}
      <div
        className="shelf-stage hidden md:flex items-center justify-center relative w-full h-[400px] lg:h-[430px] overflow-hidden select-none"
        onPointerDown={(e) => {
          dragStartX.current = e.clientX;
        }}
        onPointerUp={(e) => {
          if (dragStartX.current === null) return;
          const dx = e.clientX - dragStartX.current;
          dragStartX.current = null;
          if (Math.abs(dx) > 55) {
            step(dx < 0 ? 1 : -1);
          }
        }}
      >
        {/* Blurry soft water reflection beneath the books (no shelf line) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-[14px] w-[540px] h-[68px] shelf-reflection"
        />
        <div className="shelf-track relative w-full h-full">
          {series.map((vol, i) => (
            <ShelfBook
              key={vol.id}
              volume={vol}
              index={i}
              offset={getCircularOffset(i)}
              isActive={i === safeIndex}
              onSelect={() => onChangeActive(i)}
              onOpen={(origin) => onOpenSeries(i, origin)}
            />
          ))}
        </div>

        {/* Side prev/next controls */}
        <button
          type="button"
          onClick={() => step(-1)}
          aria-label="이전 작품"
          className="lbl absolute left-6 top-1/2 -translate-y-1/2 z-20 cursor-pointer py-2 px-2.5 hover:bg-[var(--cobalt)] hover:border-[var(--cobalt)] hover:text-[#F4F8FF] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => step(1)}
          aria-label="다음 작품"
          className="lbl absolute right-6 top-1/2 -translate-y-1/2 z-20 cursor-pointer py-2 px-2.5 hover:bg-[var(--cobalt)] hover:border-[var(--cobalt)] hover:text-[#F4F8FF] transition-colors"
        >
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Mobile responsive card switcher (<= 767px) */}
      <div className="md:hidden px-4 py-6">
        <div className="flex gap-3 overflow-x-auto pb-3 snap-x snap-mandatory">
          {series.map((vol, i) => {
            const isAct = i === safeIndex;
            return (
              <MobileCoverCard
                key={vol.id}
                volume={vol}
                index={i}
                isActive={isAct}
                onClick={() => {
                  if (isAct) {
                    onOpenSeries(i);
                  } else {
                    onChangeActive(i);
                  }
                }}
              />
            );
          })}
        </div>
      </div>

      {/* Borderless Bottom TOC with soft diffused glow beneath active item */}
      <div className="max-w-5xl mx-auto px-4 md:px-8 mt-2">
        <div className="relative pt-2">
          <div className="relative flex items-center justify-between gap-2 overflow-x-auto pb-3">
            {series.map((vol, idx) => {
              const isAct = idx === safeIndex;
              return (
                <button
                  key={vol.id}
                  type="button"
                  onClick={() => onChangeActive(idx)}
                  className={`relative flex-1 min-w-[92px] text-left py-2 px-2.5 pb-3 transition-colors cursor-pointer ocean-text-shadow ${
                    isAct ? 'text-[#A9CF5B]' : 'text-[#F5F5EF]/80 hover:text-[#F5F5EF]'
                  }`}
                >
                  <span className="block text-[10px] font-bold tracking-[0.08em] tabular-nums">
                    {vol.code}
                  </span>
                  <span className="block font-editorial text-sm font-semibold truncate mt-0.5">{vol.title}</span>
                  {isAct && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-2.5 right-6 bottom-0.5 h-[2px] bg-[#A9CF5B]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Volume Editorial Caption & Entry Trigger */}
        <div
          key={active.id}
          className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-end pb-10 ocean-text-shadow"
        >
          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2 mb-3 text-xs text-[#F5F5EF]/85">
              <span className="lbl lbl-cobalt">{active.code}</span>
              <span>{active.author}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{active.year}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{active.logs.length}개 로그</span>
            </div>

            <span className="mask-clip">
              <h1 className="anim-mask-up font-editorial text-4xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-balance text-[#F5F5EF]">
                {active.title}
              </h1>
            </span>

            <span className="mask-clip mt-1.5">
              <p className="anim-mask-up-d1 font-script text-2xl sm:text-[1.85rem] leading-tight text-[#A9CF5B]">
                {active.subtitle}
              </p>
            </span>

            <span className="mask-clip mt-3.5">
              <p className="anim-mask-up-d2 text-sm sm:text-[15px] leading-relaxed max-w-2xl text-[#F5F5EF]/90">
                {active.synopsis}
              </p>
            </span>
          </div>

          <div className="lg:col-span-5 flex flex-col lg:items-end gap-4">
            <div className="flex flex-wrap lg:justify-end gap-x-3 gap-y-1 text-xs text-[var(--muted)]">
              {active.pairings.length > 0 && (
                <span>
                  <strong className="font-semibold text-[var(--ink)]">페어링</strong>{' '}
                  {active.pairings.join(', ')}
                </span>
              )}
              {active.characters.length > 0 && (
                <span>
                  <strong className="font-semibold text-[var(--ink)]">인물</strong>{' '}
                  {active.characters.join(', ')}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  onOpenSeries(safeIndex, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
                }}
                className="lbl lbl-cobalt cursor-pointer py-2.5 px-5 text-xs hover:bg-[#A9CF5B] hover:border-[#A9CF5B] hover:text-[#0A0F14] transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>로그 아카이브 열기</span>
              </button>
              <button
                type="button"
                onClick={onAddSeries}
                className="lbl cursor-pointer py-2.5 px-4 text-xs hover:bg-[#3F6FC4] hover:border-[#3F6FC4] hover:text-[#F5F5EF] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>새 작품</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

const MobileCoverCard: React.FC<{
  volume: SeriesVolume;
  index: number;
  isActive: boolean;
  onClick: () => void;
}> = ({ volume, index, isActive, onClick }) => {
  const url = useResolvedImageUrl(volume.cover);
  const theme = COVER_THEMES[index % COVER_THEMES.length];
  return (
    <button
      type="button"
      onClick={onClick}
      className={`snap-center shrink-0 w-[205px] aspect-[3/4] relative overflow-hidden rounded-[2px] text-left transition-all border-0 ${
        isActive ? 'scale-100' : 'scale-[0.94]'
      }`}
      style={{
        backgroundColor: theme.bg,
        color: theme.ink,
        boxShadow: isActive
          ? '0 20px 44px rgba(0, 0, 0, 0.68), 0 0 0 1px rgba(245, 245, 239, 0.35)'
          : '0 14px 28px rgba(0, 0, 0, 0.52)',
      }}
    >
      {url ? (
        <>
          <img
            src={url}
            alt={volume.title}
            referrerPolicy="no-referrer"
            style={cropToStyle(volume.cover.crop)}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 bg-[#F5F5EF] text-[#0A0F14] p-3.5">
            <p className="text-[10px] font-bold tracking-[0.1em] text-[#3F6FC4]">{volume.code}</p>
            <p className="font-editorial text-lg leading-tight font-bold mt-0.5">{volume.title}</p>
          </div>
        </>
      ) : (
        <div className="relative w-full h-full flex flex-col justify-between">
          <div className="px-4 pt-3.5 flex items-center justify-between text-[10px] font-bold">
            <span>{volume.code}</span>
            <span className="tabular-nums">{volume.year.slice(-2)}</span>
          </div>
          {theme.hasPlanetCrop && (
            <div className="mx-auto my-auto w-[112px] h-[112px] rounded-full overflow-hidden">
              <img
                src={PLANET_CROP_URL}
                alt=""
                draggable={false}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover scale-[1.18]"
              />
            </div>
          )}
          <div className="bg-[#F5F5EF] text-[#0A0F14] px-3.5 py-3 mt-auto">
            {volume.subtitle && (
              <p className="font-script text-base leading-none text-[#3F6FC4] mb-0.5 truncate">
                {volume.subtitle}
              </p>
            )}
            <span className="font-editorial text-base leading-tight font-bold block truncate">
              {volume.title}
            </span>
          </div>
        </div>
      )}
    </button>
  );
};
