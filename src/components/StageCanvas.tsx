import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Gamepad2, SlidersHorizontal } from 'lucide-react';
import { BlueprintPairItem, StageObjectItem } from '../data/pairs';
import { processImageToLineArt } from '../utils/lineArtProcessor';
import { CatLoader } from './CatLoader';
import { useResolvedFsMedia } from '../hooks/useLazyMediaUrl';

interface StageCanvasProps {
  pairs: BlueprintPairItem[];
  activeIndex: number;
  studioOpen: boolean;
  canEdit?: boolean;
  miniGameOpen?: boolean;
  selectedObjectId: string | null;
  slideDirection: 'next' | 'prev' | null;
  onChangeIndex: (nextIdx: number, dir: 'next' | 'prev') => void;
  onToggleStudio: () => void;
  onToggleMiniGame?: () => void;
  onSelectObject: (id: string | null) => void;
  onMoveObject: (id: string, x: number, y: number) => void;
  onOpenLetterIntro: () => void;
}

interface ProcessedObjectViewProps {
  obj: StageObjectItem;
  defaultInkColor: string;
  selected: boolean;
  draggable: boolean;
  onPointerDownDrag: (e: React.PointerEvent, obj: StageObjectItem) => void;
}

const ProcessedObjectView: React.FC<ProcessedObjectViewProps> = ({
  obj,
  defaultInkColor,
  selected,
  draggable,
  onPointerDownDrag,
}) => {
  const effectiveInk = obj.inkColor || defaultInkColor;
  const resolvedSrc = useResolvedFsMedia(obj.src, 'full');
  const [processedSrc, setProcessedSrc] = useState<string>(resolvedSrc ?? '');
  const [isReady, setIsReady] = useState(obj.renderMode === 'original' && Boolean(resolvedSrc));

  useEffect(() => {
    if (!resolvedSrc) {
      setProcessedSrc('');
      setIsReady(false);
      return;
    }
    if (obj.renderMode === 'original') {
      setProcessedSrc(resolvedSrc);
      setIsReady(true);
      return;
    }

    let alive = true;
    setIsReady(false);
    processImageToLineArt(resolvedSrc, {
      mode: obj.lineArtMode,
      strength: obj.strength,
      contrast: obj.contrast,
      inkColor: effectiveInk,
      removeBackground: true,
    })
      .then((url) => {
        if (!alive) return;
        setProcessedSrc(url);
        setIsReady(true);
      })
      .catch(() => {
        if (!alive) return;
        setProcessedSrc(resolvedSrc);
        setIsReady(true);
      });

    return () => {
      alive = false;
    };
  }, [resolvedSrc, obj.renderMode, obj.lineArtMode, obj.strength, obj.contrast, effectiveInk]);

  const widthPct = Math.round(Math.min(72, Math.max(12, 34 * obj.scale)));

  return (
    <div
      onPointerDown={(e) => {
        if (draggable) {
          onPointerDownDrag(e, obj);
        }
      }}
      style={{
        left: `${50 + obj.x}%`,
        top: `${48 + obj.y}%`,
        width: `${widthPct}%`,
        zIndex: obj.zIndex,
        transform: `translate(-50%, -50%) rotate(${obj.rotate}deg)`,
      }}
      className={`absolute max-w-[520px] select-none transition-opacity duration-300 ${
        isReady ? 'opacity-100' : 'opacity-0'
      } ${
        draggable
          ? 'cursor-grab active:cursor-grabbing'
          : 'pointer-events-none'
      } ${
        selected && draggable
          ? 'ring-1 ring-dashed ring-[#1D4ED8] ring-offset-4 ring-offset-[#F7F6F2]/70'
          : ''
      }`}
    >
      {!isReady && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <CatLoader variant="inline" size="sm" label="" inkColor={effectiveInk} />
        </div>
      )}
      {processedSrc ? (
        <img
          src={processedSrc}
          alt={obj.name}
          draggable={false}
          decoding="async"
          referrerPolicy="no-referrer"
          style={{
            filter:
              obj.renderMode === 'lineart'
                ? 'url(#blueprint-ink-jitter) drop-shadow(0 6px 12px rgba(29, 78, 216, 0.08))'
                : 'drop-shadow(0 14px 24px rgba(15, 23, 42, 0.16))',
          }}
          className={`w-full h-auto block object-contain ${
            obj.renderMode === 'lineart' ? 'mix-blend-multiply' : ''
          }`}
        />
      ) : (
        <div className="w-full aspect-square skeleton-shimmer-light rounded-sm" aria-hidden="true" />
      )}
      {selected && draggable && (
        <span className="pointer-events-none absolute -top-6 left-0 px-1.5 py-0.5 bg-[#1E3A8A] text-[#F7F6F2] font-ibm-mono text-[9px] tracking-[0.08em] whitespace-nowrap">
          {obj.name}
        </span>
      )}
    </div>
  );
};

/**
 * Stage 1: Warm Off-White Paper (#F7F6F2) + Vintage Blueprint Blue Line-Art Object Cluster
 * + Rough Brush-Distorted Gothic "Bianco" SVG Overlay + Broken Hand-Drawn Bottom Line.
 */
export const StageCanvas: React.FC<StageCanvasProps> = ({
  pairs,
  activeIndex,
  studioOpen,
  canEdit = false,
  miniGameOpen = false,
  selectedObjectId,
  slideDirection,
  onChangeIndex,
  onToggleStudio,
  onToggleMiniGame,
  onSelectObject,
  onMoveObject,
  onOpenLetterIntro,
}) => {
  const pair = pairs[activeIndex] ?? pairs[0];
  const stageRef = useRef<HTMLDivElement | null>(null);
  const swipeStartX = useRef<number | null>(null);
  const swipeDistance = useRef(0);
  const draggingObjRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  if (!pair) return null;

  const total = pairs.length;
  const prevIdx = (activeIndex - 1 + total) % total;
  const nextIdx = (activeIndex + 1) % total;

  const handleObjectPointerDown = (e: React.PointerEvent, obj: StageObjectItem) => {
    e.stopPropagation();
    onSelectObject(obj.id);
    draggingObjRef.current = {
      id: obj.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: obj.x,
      origY: obj.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleStagePointerMove = (e: React.PointerEvent) => {
    if (draggingObjRef.current && stageRef.current) {
      const rect = stageRef.current.getBoundingClientRect();
      const dxPct = ((e.clientX - draggingObjRef.current.startClientX) / Math.max(1, rect.width)) * 100;
      const dyPct = ((e.clientY - draggingObjRef.current.startClientY) / Math.max(1, rect.height)) * 100;
      const nextX = Math.max(-46, Math.min(46, Math.round((draggingObjRef.current.origX + dxPct) * 2) / 2));
      const nextY = Math.max(-42, Math.min(42, Math.round((draggingObjRef.current.origY + dyPct) * 2) / 2));
      onMoveObject(draggingObjRef.current.id, nextX, nextY);
      return;
    }

    if (swipeStartX.current !== null) {
      swipeDistance.current = e.clientX - swipeStartX.current;
    }
  };

  const handleStagePointerUp = () => {
    if (draggingObjRef.current) {
      draggingObjRef.current = null;
      return;
    }
    if (swipeStartX.current !== null) {
      const dx = swipeDistance.current;
      swipeStartX.current = null;
      if (Math.abs(dx) > 65 && total > 1 && !studioOpen) {
        if (dx < 0) onChangeIndex(nextIdx, 'next');
        else onChangeIndex(prevIdx, 'prev');
      }
    }
  };

  const handleStagePointerDown = (e: React.PointerEvent) => {
    if (studioOpen) return;
    if ((e.target as HTMLElement).closest('button, input, label, select')) return;
    swipeStartX.current = e.clientX;
    swipeDistance.current = 0;
  };

  const sortedObjects = [...pair.objects].sort((a, b) => a.zIndex - b.zIndex);

  const stageAnimClass =
    slideDirection === 'next'
      ? 'pair-slide-next'
      : slideDirection === 'prev'
        ? 'pair-slide-prev'
        : '';

  return (
    <section
      aria-label="청사진 라인아트 메인 스테이지"
      onPointerDown={handleStagePointerDown}
      onPointerMove={handleStagePointerMove}
      onPointerUp={handleStagePointerUp}
      onPointerCancel={handleStagePointerUp}
      className="relative w-full min-h-[calc(100dvh-3.5rem)] bg-[#F7F6F2] text-[#1E3A8A] flex flex-col justify-between overflow-x-clip overflow-y-hidden select-none"
    >
      {/* Hidden SVG filters: paper grain, fountain-pen micro jitter & brush-distorted gothic text */}
      <svg className="sr-only" aria-hidden="true" width="0" height="0">
        <defs>
          <filter id="vintage-paper-fiber" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.65"
              numOctaves="3"
              seed="11"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>

          <filter id="blueprint-ink-jitter" x="-4%" y="-4%" width="108%" height="108%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.045"
              numOctaves="2"
              seed="5"
              result="inkNoise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="inkNoise"
              scale="1.4"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>

          <filter id="bianco-brush-distort" x="-8%" y="-12%" width="116%" height="124%">
            <feTurbulence
              type="turbulence"
              baseFrequency="0.022 0.068"
              numOctaves="3"
              seed="17"
              result="brushNoise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="brushNoise"
              scale="5.8"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      {/* Subtle Warm Off-White Paper Texture & Faint Aging Edge Vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.048] z-0"
        style={{ filter: 'url(#vintage-paper-fiber)', backgroundColor: '#7A7265' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background:
            'radial-gradient(ellipse 84% 78% at 50% 48%, rgba(255,255,255,0) 48%, rgba(30,58,138,0.038) 100%)',
        }}
      />

      {/* ===== Top Editorial Micro Metadata + Collapsed Studio Drawer Trigger ===== */}
      <div className="relative z-30 w-full max-w-[1380px] mx-auto px-6 sm:px-10 pt-5 flex items-center justify-between gap-4">
        <div
          style={{ color: pair.inkColor }}
          className="flex items-center gap-2.5 font-ibm-mono text-[10.5px] tracking-[0.18em] uppercase tabular-nums opacity-82"
        >
          <span className="font-semibold">{pair.code}</span>
          <span aria-hidden="true" className="opacity-45">·</span>
          <span className="hidden sm:inline">{pair.edition}</span>
        </div>

        {canEdit && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleStudio();
              }}
              style={{
                borderColor: studioOpen ? pair.inkColor : `${pair.inkColor}48`,
                backgroundColor: studioOpen ? pair.inkColor : 'transparent',
                color: studioOpen ? '#F7F6F2' : pair.inkColor,
              }}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 px-3 py-1.5 border font-ibm-mono text-[10px] font-medium tracking-[0.1em] uppercase transition-colors cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>{studioOpen ? '스튜디오 닫기' : '오브젝트 스튜디오'}</span>
            </button>
          </div>
        )}
      </div>

      {/* ===== CENTER CLUSTER STAGE: Processed Blue Line-Art Objects + Overlaid 'Bianco' Brush Gothic ===== */}
      <div className="relative z-20 flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-12 lg:px-16 flex items-center justify-center py-4">
        {/* Subtle Previous Arrow */}
        {total > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChangeIndex(prevIdx, 'prev');
            }}
            aria-label="이전 페어"
            style={{ color: pair.inkColor }}
            className="hidden sm:flex absolute left-4 lg:left-7 top-1/2 -translate-y-1/2 z-40 w-10 h-10 items-center justify-center opacity-55 hover:opacity-100 hover:-translate-x-0.5 transition-all cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6 stroke-[1.5]" />
          </button>
        )}

        {/* Subtle Next Arrow */}
        {total > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChangeIndex(nextIdx, 'next');
            }}
            aria-label="다음 페어"
            style={{ color: pair.inkColor }}
            className="hidden sm:flex absolute right-4 lg:right-7 top-1/2 -translate-y-1/2 z-40 w-10 h-10 items-center justify-center opacity-55 hover:opacity-100 hover:translate-x-0.5 transition-all cursor-pointer"
          >
            <ChevronRight className="w-6 h-6 stroke-[1.5]" />
          </button>
        )}

        {/* Central Folio Frame */}
        <div
          key={pair.id}
          ref={stageRef}
          onClick={() => {
            if (studioOpen) {
              onSelectObject(null);
            }
          }}
          className={`relative w-full max-w-[920px] h-[60vh] min-h-[400px] max-h-[600px] flex items-center justify-center ${
            studioOpen ? 'cursor-default' : ''
          } ${stageAnimClass}`}
        >
          {/* Clustered Processed Line-Art Objects */}
          {sortedObjects.map((obj) => (
            <ProcessedObjectView
              key={obj.id}
              obj={obj}
              defaultInkColor={pair.inkColor}
              selected={obj.id === selectedObjectId}
              draggable={studioOpen}
              onPointerDownDrag={handleObjectPointerDown}
            />
          ))}

          {/* Empty state hint if user removes all objects */}
          {sortedObjects.length === 0 && (
            <p
              style={{ color: pair.inkColor }}
              className="font-ibm-mono text-[11px] tracking-[0.14em] opacity-55 text-center px-4"
            >
              오브젝트 스튜디오에서 PNG / JPG 이미지를 추가하세요
            </p>
          )}

          {/* Clickable Centerpiece 'Bianco' Rough Brush/Marker-Distorted Gothic Typography (opens LetterIntroModal!) */}
          <div
            className={`relative z-[30] w-full flex flex-col items-center justify-center transition-transform duration-500 ${
              studioOpen ? 'opacity-65 pointer-events-none' : ''
            }`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (!studioOpen) {
                  onOpenLetterIntro();
                }
              }}
              aria-label={`${pair.title || 'Bianco'} 자기소개 편지 열기`}
              className="bianco-trigger group/bianco relative w-[88%] sm:w-[78%] lg:w-[74%] max-w-[660px] flex flex-col items-center cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#1D4ED8]/60"
            >
              <svg
                viewBox="0 0 860 232"
                aria-hidden="true"
                className="w-full h-auto overflow-visible"
              >
                {/* Soft off-white paper halo layer so 'Bianco' remains crisply legible over dense blue ink lines */}
                <text
                  x="50%"
                  y="58%"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="#F7F6F2"
                  stroke="#F7F6F2"
                  strokeWidth="28"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  opacity="0.88"
                  className="bianco-ink-word"
                  style={{
                    fontFamily: '"Playfair Display", "Bodoni Moda", Georgia, serif',
                    fontSize: '158px',
                    fontWeight: 700,
                    fontStyle: 'italic',
                    letterSpacing: '-0.03em',
                  }}
                >
                  {pair.title || 'Bianco'}
                </text>

                {/* Main rough brush-marker distorted Gothic ink fill */}
                <text
                  x="50%"
                  y="58%"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={pair.inkColor}
                  stroke={pair.inkColor}
                  strokeWidth="1.5"
                  filter="url(#bianco-brush-distort)"
                  className="bianco-ink-word"
                  style={{
                    fontFamily: '"Playfair Display", "Bodoni Moda", Georgia, serif',
                    fontSize: '158px',
                    fontWeight: 700,
                    fontStyle: 'italic',
                    letterSpacing: '-0.03em',
                  }}
                >
                  {pair.title || 'Bianco'}
                </text>

                {/* Hand-drawn sketch underline revealed on hover */}
                <path
                  d="M 148 202 Q 320 212, 468 198 T 714 204"
                  fill="none"
                  stroke={pair.inkColor}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  pathLength="1"
                  className="bianco-sketch-line"
                />
                <path
                  d="M 192 212 Q 420 202, 668 214"
                  fill="none"
                  stroke={pair.inkColor}
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  pathLength="1"
                  opacity="0.65"
                  className="bianco-sketch-line"
                  style={{ transitionDelay: '70ms' }}
                />
              </svg>

              <span
                style={{ color: pair.inkColor }}
                className="mt-1 px-3 py-0.5 bg-[#F7F6F2]/88 font-ibm-mono text-[10.5px] sm:text-[11px] tracking-[0.2em] uppercase text-center flex items-center gap-2"
              >
                <span>{pair.subtitle}</span>
                <span className="opacity-0 -translate-x-1 group-hover/bianco:opacity-75 group-hover/bianco:translate-x-0 transition-all text-[9.5px] tracking-[0.12em]">
                  · 편지 열기
                </span>
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* ===== BOTTOM: Hand-Drawn Broken Horizontal Ink Line + Tiny Index / 100% / Entry Trigger ===== */}
      <footer className="relative z-30 w-full max-w-[1380px] mx-auto px-4 sm:px-10 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-7">
        {/* Hand-drawn broken fountain-pen horizontal line */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 18"
          preserveAspectRatio="none"
          className="w-full h-[14px] overflow-visible opacity-72"
        >
          <path
            d="M4 9 Q 120 7, 252 9.5 M272 9.2 Q 460 11, 648 8.4 M662 8.7 Q 810 10.5, 976 8.8 M994 9.1 Q 1098 7.5, 1196 9.4"
            fill="none"
            stroke={pair.inkColor}
            strokeWidth="1.35"
            strokeLinecap="round"
          />
          <circle cx="262" cy="9.4" r="1.2" fill={pair.inkColor} />
          <circle cx="985" cy="8.9" r="1.1" fill={pair.inkColor} />
        </svg>

        <div
          style={{ color: pair.inkColor }}
          className="mt-2.5 flex flex-wrap items-center justify-between gap-4 font-ibm-mono text-[10px] tracking-[0.18em] uppercase tabular-nums"
        >
          {/* Left: Pair dots / switcher (including mobile arrows) */}
          <div className="flex items-center gap-1 sm:gap-3">
            <button
              type="button"
              onClick={() => onChangeIndex(prevIdx, 'prev')}
              aria-label="이전 페어"
              className="sm:hidden min-w-[44px] min-h-[44px] flex items-center justify-center opacity-75 hover:opacity-100 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1 sm:gap-3">
              {pairs.map((p, idx) => {
                const isAct = idx === activeIndex;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onChangeIndex(idx, idx > activeIndex ? 'next' : 'prev')}
                    className={`min-w-[36px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center cursor-pointer transition-opacity whitespace-nowrap ${
                      isAct
                        ? 'opacity-100 font-semibold underline underline-offset-4'
                        : 'opacity-45 hover:opacity-85'
                    }`}
                  >
                    {String(idx + 1).padStart(2, '0')}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onChangeIndex(nextIdx, 'next')}
              aria-label="다음 페어"
              className="sm:hidden min-w-[44px] min-h-[44px] flex items-center justify-center opacity-75 hover:opacity-100 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Right: Quiet archival readout echo ("100%") + Bottom-right MINI GAME trigger */}
          <div className="flex items-center gap-3.5 sm:gap-4">
            <span className="hidden sm:inline opacity-62 whitespace-nowrap">
              {pair.subtitle} &nbsp;/&nbsp; 100%
            </span>
            {onToggleMiniGame && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleMiniGame();
                }}
                aria-expanded={miniGameOpen}
                aria-controls="y2k-minigame-window"
                style={{
                  borderColor: miniGameOpen ? pair.inkColor : `${pair.inkColor}66`,
                  backgroundColor: miniGameOpen ? pair.inkColor : '#F7F6F2',
                  color: miniGameOpen ? '#F7F6F2' : pair.inkColor,
                }}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 px-3.5 sm:px-3 py-1.5 border font-ibm-mono text-[10px] font-semibold tracking-[0.1em] uppercase transition-colors cursor-pointer whitespace-nowrap hover:opacity-90"
              >
                <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                <span>{miniGameOpen ? 'CLOSE' : 'MINI GAME'}</span>
              </button>
            )}
          </div>
        </div>
      </footer>
    </section>
  );
};
