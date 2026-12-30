import React, { useEffect, useRef, useState } from 'react';
import { Check, Gamepad2, ImagePlus, Minus, Pencil, Square, X } from 'lucide-react';
import { AppView, ArchiveMeta, HomeProfileMeta } from '../types';
import { storageAdapter } from '../modules/storage';
import { UnfoldingIntroModal } from './UnfoldingIntroModal';
import { EditorialCollageSlot } from './home/EditorialCollageSlot';
import { StarJourneyGame } from '../minigame/StarJourneyGame';
import paperGrainImg from '../assets/images/archival_paper_grain_1798547951647.jpg';

const WHALE_ART_SRC = '/assets/aistudio/4f4c61404553f827947a1d3085b3befa_c7b2517e.jpg';
const SPARKLES_TWIN_SRC = '/assets/aistudio/27452ae6e518827838c867b871d09010_db3ab17d.jpg';
const MOON_INK_SRC = '/assets/aistudio/c9839d268c27f99f8f6fa3983ec183d4_61a722cf.jpg';
const NIGHT_SEA_SRC = '/assets/aistudio/e73b8bdcbdf331c54e96d3249b236e78_6bbfc762.jpg';

const COLLAGE_STORAGE_KEY = 'bianco_editorial_collage_slots_v1';
const CAPTION_STORAGE_KEY = 'bianco_home_caption_v1';

const DEFAULT_CAPTION =
  'Midnight sea impressions,\ncollected on cobalt grid paper.\nArchive edition 01.';

type CollageSlotKey = 'mainPolaroid' | 'subPolaroid' | 'whale' | 'moon';
type CollageAssetMap = Partial<Record<CollageSlotKey, string>>;

export const DEFAULT_HOME_PROFILE: HomeProfileMeta = {
  nickname: '[닉네임]',
  bio: '[자기소개를 여기에 입력하세요. 편집을 눌러 프로필 사진, 닉네임, 소개글, 해시태그를 바꿀 수 있습니다.]',
  hashtags: ['#기록', '#로그아카이브', '#메모'],
};

interface HomeViewProps {
  meta: ArchiveMeta;
  profileCount: number;
  totalLogCount: number;
  onNavigate: (view: AppView) => void;
  onUpdateHomeProfile: (next: HomeProfileMeta) => void;
}

function readStoredAssetMap(): CollageAssetMap {
  try {
    const raw = localStorage.getItem(COLLAGE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as CollageAssetMap) : {};
  } catch {
    return {};
  }
}

function writeStoredAssetMap(map: CollageAssetMap): void {
  try {
    localStorage.setItem(COLLAGE_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

export const HomeView: React.FC<HomeViewProps> = ({
  meta,
  onUpdateHomeProfile,
}) => {
  const homeProfile = meta.homeProfile ?? DEFAULT_HOME_PROFILE;

  const [introOpen, setIntroOpen] = useState(false);
  const [miniGameOpen, setMiniGameOpen] = useState(false);
  const [slotEditTrayOpen, setSlotEditTrayOpen] = useState(false);

  // Track alpha transparency on custom uploaded whale/moon PNGs
  const [whaleHasAlpha, setWhaleHasAlpha] = useState(false);
  const [moonHasAlpha, setMoonHasAlpha] = useState(false);

  // Editable top-left English caption (persisted locally)
  const [caption, setCaption] = useState<string>(() => {
    try {
      return localStorage.getItem(CAPTION_STORAGE_KEY) || DEFAULT_CAPTION;
    } catch {
      return DEFAULT_CAPTION;
    }
  });
  const [editingCaption, setEditingCaption] = useState(false);
  const [draftCaption, setDraftCaption] = useState(caption);

  // Persisted 4 IndexedDB collage slots
  const [assetIds, setAssetIds] = useState<CollageAssetMap>({});
  const [customUrls, setCustomUrls] = useState<Partial<Record<CollageSlotKey, string>>>({});

  // Direct-DOM mouse parallax refs (60fps, zero React re-renders)
  const gridLayerRef = useRef<HTMLDivElement | null>(null);
  const darkZoneRef = useRef<HTMLDivElement | null>(null);
  const typoLayerRef = useRef<HTMLDivElement | null>(null);
  const mainPolaroidRef = useRef<HTMLDivElement | null>(null);
  const subPolaroidRef = useRef<HTMLDivElement | null>(null);
  const whaleLayerRef = useRef<HTMLDivElement | null>(null);
  const moonLayerRef = useRef<HTMLDivElement | null>(null);
  const lineLayerRef = useRef<HTMLDivElement | null>(null);

  // Hydrate all 4 custom collage image URLs from IndexedDB on mount
  useEffect(() => {
    let alive = true;
    const saved = readStoredAssetMap();
    setAssetIds(saved);

    const keys: CollageSlotKey[] = ['mainPolaroid', 'subPolaroid', 'whale', 'moon'];
    keys.forEach((key) => {
      const id = saved[key];
      if (!id) return;
      storageAdapter
        .getAssetUrl(id)
        .then((url) => {
          if (!alive) return;
          if (url) {
            setCustomUrls((prev) => ({ ...prev, [key]: url }));
          }
        })
        .catch(() => {
          // ignore missing asset
        });
    });

    return () => {
      alive = false;
    };
  }, []);

  // Smooth multi-depth mouse parallax effect (respects prefers-reduced-motion)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;

    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let rafId = 0;

    const onMove = (e: MouseEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      targetX = nx;
      targetY = ny;
    };

    const onLeave = () => {
      targetX = 0;
      targetY = 0;
    };

    const applyLayer = (el: HTMLDivElement | null, x: number, y: number, extra = '') => {
      if (!el) return;
      el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)${extra ? ` ${extra}` : ''}`;
    };

    const tick = () => {
      curX += (targetX - curX) * 0.065;
      curY += (targetY - curY) * 0.065;

      applyLayer(gridLayerRef.current, curX * -5, curY * -5);
      applyLayer(darkZoneRef.current, curX * -10, curY * -8);
      applyLayer(lineLayerRef.current, curX * 8, curY * 6);
      applyLayer(typoLayerRef.current, curX * 6, curY * 5);
      applyLayer(mainPolaroidRef.current, curX * 10, curY * 8, 'rotate(3deg)');
      applyLayer(subPolaroidRef.current, curX * 14, curY * 12, 'rotate(-4deg)');
      applyLayer(moonLayerRef.current, curX * 10, curY * 8, 'rotate(-4deg)');
      applyLayer(whaleLayerRef.current, curX * 18, curY * 14, 'rotate(-5deg)');

      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  // Close mini-game with Escape when intro modal is closed
  useEffect(() => {
    if (!miniGameOpen || introOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMiniGameOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [miniGameOpen, introOpen]);

  const handleSaveCaption = () => {
    const trimmed = draftCaption.trim() || DEFAULT_CAPTION;
    setCaption(trimmed);
    setEditingCaption(false);
    try {
      localStorage.setItem(CAPTION_STORAGE_KEY, trimmed);
    } catch {
      // ignore
    }
  };

  const handleUploadSlot = async (key: CollageSlotKey, file: File) => {
    const previousId = assetIds[key];
    const uploaded = await storageAdapter.uploadImage(file, {
      maxDimension: 2000,
      quality: 0.9,
    });

    const nextMap: CollageAssetMap = { ...assetIds, [key]: uploaded.assetId };
    setAssetIds(nextMap);
    writeStoredAssetMap(nextMap);
    setCustomUrls((prev) => ({ ...prev, [key]: uploaded.previewUrl }));

    if (previousId && previousId !== uploaded.assetId) {
      storageAdapter.deleteAsset(previousId).catch(() => {});
    }
  };

  const handleResetSlot = (key: CollageSlotKey) => {
    const previousId = assetIds[key];
    const nextMap: CollageAssetMap = { ...assetIds };
    delete nextMap[key];
    setAssetIds(nextMap);
    writeStoredAssetMap(nextMap);
    setCustomUrls((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (key === 'whale') setWhaleHasAlpha(false);
    if (key === 'moon') setMoonHasAlpha(false);
    if (previousId) {
      storageAdapter.deleteAsset(previousId).catch(() => {});
    }
  };

  const quickUploadSlot = async (key: CollageSlotKey, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await handleUploadSlot(key, file);
  };

  const isCustomWhale = Boolean(customUrls.whale);
  const isCustomMoon = Boolean(customUrls.moon);

  // Default JPG cutouts blend directly against sibling layers (NO stacking context traps!)
  const whaleUseMultiply = !isCustomWhale || !whaleHasAlpha;
  const moonUseScreen = !isCustomMoon;

  return (
    <section
      aria-label="일본 에디토리얼 콜라주 메인 화면"
      className="editorial-home-stage relative w-full min-h-screen lg:h-screen overflow-hidden bg-[#F4F6F9] text-[#0E1015]"
    >
      {/* ===== Layer 0: Off-White Graph-Paper Grid & Fine Photographic Paper Grain ===== */}
      <div
        ref={gridLayerRef}
        aria-hidden="true"
        className="pointer-events-none select-none absolute -inset-6 z-0 editorial-graph-paper will-change-transform"
      />
      <img
        src={paperGrainImg}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-[0.12] mix-blend-multiply z-[1]"
      />

      {/* ===== Layer 1: Dramatic Right-Edge to Bottom-Right Ink Black + Cobalt Duotone Zone ===== */}
      <div
        ref={darkZoneRef}
        aria-hidden="true"
        className="pointer-events-none select-none absolute -right-12 -bottom-16 top-[-8%] w-[40vw] sm:w-[32vw] lg:w-[23vw] z-[2] will-change-transform overflow-hidden"
        style={{
          clipPath: 'polygon(30% 0%, 100% 0%, 100% 100%, 0% 100%, 12% 68%, 22% 34%)',
        }}
      >
        <div className="w-full h-full bg-[#0E1015]" />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 96% 80% at 62% 30%, rgba(10, 66, 184, 0.92) 0%, rgba(10, 66, 184, 0.36) 54%, rgba(14, 16, 21, 0.96) 100%)',
          }}
        />
      </div>

      {/* ===== Layer 2: Restrained 1-2px Cobalt Diagonal Hairlines & Fine Crosshair Marks (Zero solid blue boxes) ===== */}
      <div
        ref={lineLayerRef}
        aria-hidden="true"
        className="pointer-events-none select-none hidden md:block absolute inset-0 z-[4] will-change-transform"
      >
        {/* Crisp diagonal cobalt hairline crossing top-right editorial space */}
        <span className="absolute top-[11%] left-[44%] w-[160px] lg:w-[210px] h-[1.5px] bg-[#0A42B8]/75 rotate-[28deg] origin-left" />
        {/* Crisp thin diagonal rule near bottom-center collage border */}
        <span className="absolute bottom-[18%] left-[45.5%] w-[92px] lg:w-[130px] h-[1px] bg-[#0A42B8]/65 -rotate-[32deg] origin-left" />
        {/* Delicate muted moonlight yellow vertical accent along the dark contrast edge */}
        <span className="absolute top-[19%] right-[17.5%] w-[2px] h-[96px] bg-[#F2D15B] -rotate-[10deg] opacity-90" />

        {/* Subtle editorial '+' crosshair marks (pure 1px hairlines) */}
        <span className="absolute top-[16%] left-[47%] w-3.5 h-3.5">
          <span className="absolute top-1/2 inset-x-0 h-[1px] -translate-y-1/2 bg-[#0A42B8]/70" />
          <span className="absolute left-1/2 inset-y-0 w-[1px] -translate-x-1/2 bg-[#0A42B8]/70" />
        </span>
        <span className="absolute bottom-[28%] left-[42%] w-3 h-3">
          <span className="absolute top-1/2 inset-x-0 h-[1px] -translate-y-1/2 bg-[#0A42B8]/55" />
          <span className="absolute left-1/2 inset-y-0 w-[1px] -translate-x-1/2 bg-[#0A42B8]/55" />
        </span>
        <span className="absolute top-[34%] right-[24%] w-3 h-3 rotate-45">
          <span className="absolute top-1/2 inset-x-0 h-[1px] -translate-y-1/2 bg-[#0A42B8]/65" />
          <span className="absolute left-1/2 inset-y-0 w-[1px] -translate-x-1/2 bg-[#0A42B8]/65" />
        </span>
      </div>

      {/* Inverted Crisp White Sparkle inside Right Black/Cobalt Zone (mix-blend-screen directly on outer container!) */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none hidden md:block absolute top-[43%] right-[3.2%] w-[96px] lg:w-[122px] z-[6] rotate-[14deg] mix-blend-screen"
      >
        <img
          src={SPARKLES_TWIN_SRC}
          alt=""
          className="w-full h-auto editorial-sparkle-screen opacity-88"
        />
      </div>

      {/* Big Editorial Edition Numeral tucked cleanly in bottom-right black corner */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none hidden md:block absolute bottom-6 right-7 z-[25] font-cormorant font-semibold italic text-[4.4rem] lg:text-[5.25rem] leading-none text-[#F4F6F9] tracking-[-0.04em]"
      >
        01
      </div>

      {/* ===== DIRECT-SIBLING RIGHT 55% COLLAGE STAGE ITEMS (Desktop) =====
          Placed directly inside <section> (NOT inside an isolated z-index wrapper!)
          so mix-blend-multiply on the whale and mix-blend-screen on the inverted moon
          blend seamlessly with the polaroids, graph paper, and dark zone below. */}

      {/* Slot 1: Central LARGE Polaroid Frame (softly rotated +3deg, strictly inside right 55%) */}
      <div
        ref={mainPolaroidRef}
        style={{ transform: 'rotate(3deg)' }}
        className="hidden lg:block absolute top-[21%] left-[53.5%] w-[35.5vw] max-w-[520px] aspect-[4/3.1] bg-white p-3 pb-9 editorial-polaroid-shadow z-[12] will-change-transform"
      >
        <EditorialCollageSlot
          customUrl={customUrls.mainPolaroid ?? null}
          defaultSrc={NIGHT_SEA_SRC}
          alt="메인 폴라로이드 사진"
          slotLabel="큰 폴라로이드"
          placeholderCode="PLATE 01"
          objectFit="cover"
          imgClassName="editorial-night-blue-grade"
          onUploadFile={(f) => handleUploadSlot('mainPolaroid', f)}
          onReset={() => handleResetSlot('mainPolaroid')}
          className="w-full h-full bg-[#0A255E]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none select-none absolute bottom-2.5 right-3.5 font-cormorant italic text-[12px] tracking-[0.06em] text-[#0E1015]/50"
        >
          No. 01 — Nocturne Sea
        </span>
      </div>

      {/* Slot 2: Smaller Overlapping Polaroid Frame (softly rotated -4deg, starts cleanly at 47.5% — zero overlap with left 45% text!) */}
      <div
        ref={subPolaroidRef}
        style={{ transform: 'rotate(-4deg)' }}
        className="hidden lg:block absolute bottom-[12%] left-[47.5%] w-[14.8vw] max-w-[218px] aspect-[3/3.65] bg-white p-2.5 pb-7 editorial-polaroid-shadow-front z-[15] will-change-transform"
      >
        <EditorialCollageSlot
          customUrl={customUrls.subPolaroid ?? null}
          defaultSrc={NIGHT_SEA_SRC}
          alt="윤슬 서브 폴라로이드 사진"
          slotLabel="작은 폴라로이드"
          placeholderCode="PLATE 02"
          objectFit="cover"
          imgStyle={
            customUrls.subPolaroid
              ? undefined
              : {
                  objectPosition: '58% 48%',
                  transform: 'scale(1.85)',
                  transformOrigin: '58% 48%',
                }
          }
          imgClassName={customUrls.subPolaroid ? '' : 'editorial-ripple-duotone'}
          onUploadFile={(f) => handleUploadSlot('subPolaroid', f)}
          onReset={() => handleResetSlot('subPolaroid')}
          className="w-full h-full bg-[#0A42B8]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none select-none absolute bottom-1.5 left-2.5 font-inter text-[8px] font-semibold tracking-[0.18em] text-[#0A42B8]/75 uppercase"
        >
          RIPPLE
        </span>
      </div>

      {/* Slot 3: WHALE Cutout Object — mix-blend-multiply DIRECTLY on outer container so white background completely disappears */}
      <div
        ref={whaleLayerRef}
        style={{ transform: 'rotate(-5deg)' }}
        className={`hidden lg:block absolute top-[4%] left-[50.5%] w-[28vw] max-w-[415px] aspect-[1.06/1] z-[20] will-change-transform ${
          whaleUseMultiply ? 'mix-blend-multiply' : ''
        }`}
      >
        <EditorialCollageSlot
          customUrl={customUrls.whale ?? null}
          defaultSrc={WHALE_ART_SRC}
          alt="고래 콜라주 오브제"
          slotLabel="고래 PNG"
          placeholderCode="OBJECT 03"
          objectFit="contain"
          onAlphaDetected={setWhaleHasAlpha}
          imgClassName={
            whaleUseMultiply ? 'editorial-whale-multiply' : 'editorial-whale-alpha-shadow'
          }
          onUploadFile={(f) => handleUploadSlot('whale', f)}
          onReset={() => handleResetSlot('whale')}
          className="w-full h-full"
        />
      </div>

      {/* Slot 4: MOON Object — inverted + mix-blend-screen DIRECTLY on outer container so it merges seamlessly into the black/cobalt zone */}
      <div
        ref={moonLayerRef}
        style={{ transform: 'rotate(-4deg)' }}
        className={`hidden lg:block absolute bottom-[7%] right-[3%] w-[18.5vw] max-w-[258px] aspect-square z-[18] will-change-transform ${
          moonUseScreen ? 'mix-blend-screen' : ''
        }`}
      >
        <EditorialCollageSlot
          customUrl={customUrls.moon ?? null}
          defaultSrc={MOON_INK_SRC}
          alt="달 콜라주 오브제"
          slotLabel="달 PNG"
          placeholderCode="OBJECT 04"
          objectFit="contain"
          darkControls
          onAlphaDetected={setMoonHasAlpha}
          imgClassName={
            moonUseScreen
              ? 'editorial-moon-screen opacity-95'
              : moonHasAlpha
                ? 'drop-shadow-[0_14px_24px_rgba(0,0,0,0.45)]'
                : 'drop-shadow-[0_12px_20px_rgba(0,0,0,0.45)]'
          }
          onUploadFile={(f) => handleUploadSlot('moon', f)}
          onReset={() => handleResetSlot('moon')}
          className="w-full h-full"
        />
      </div>

      {/* ===== LEFT 45% CLEAN TYPOGRAPHY COLUMN (100% on light graph paper) ===== */}
      <div
        ref={typoLayerRef}
        className="relative z-30 w-full lg:w-[45%] min-h-[60vh] lg:min-h-0 lg:h-full flex flex-col justify-between px-6 sm:px-10 lg:pl-14 lg:pr-6 pt-16 sm:pt-20 pb-8 lg:pb-10 will-change-transform"
      >
        {/* Top-Left: Editable small English caption (duplicate 'Bianco' removed — lives solely in top-left header logo) */}
        <div className="max-w-[260px]">
          {editingCaption ? (
            <div className="flex flex-col gap-1.5 bg-[#F4F6F9]/95 p-2 border border-[#0A42B8]/50 shadow-sm">
              <textarea
                rows={3}
                autoFocus
                value={draftCaption}
                onChange={(e) => setDraftCaption(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setDraftCaption(caption);
                    setEditingCaption(false);
                  }
                }}
                className="font-inter text-[11px] leading-[1.45] text-[#0E1015] bg-white px-2 py-1 border border-[#0E1015]/20 focus:border-[#0A42B8] focus:outline-none resize-none"
              />
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setDraftCaption(caption);
                    setEditingCaption(false);
                  }}
                  className="text-[10px] font-inter text-[#0E1015]/60 hover:text-[#0E1015] cursor-pointer px-1.5 py-0.5"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={handleSaveCaption}
                  className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#0A42B8] text-[#F4F6F9] text-[10px] font-inter font-semibold cursor-pointer"
                >
                  <Check className="w-2.5 h-2.5" />
                  저장
                </button>
              </div>
            </div>
          ) : (
            <div className="group flex items-start gap-2">
              <p
                onClick={() => {
                  setDraftCaption(caption);
                  setEditingCaption(true);
                }}
                title="클릭하여 캡션 편집"
                className="font-inter text-[11px] sm:text-[11.5px] font-medium leading-[1.58] tracking-[0.02em] text-[#0E1015]/82 whitespace-pre-line cursor-text hover:text-[#0A42B8] transition-colors"
              >
                {caption}
              </p>
              <button
                type="button"
                onClick={() => {
                  setDraftCaption(caption);
                  setEditingCaption(true);
                }}
                aria-label="영문 캡션 편집"
                className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity p-1 text-[#0A42B8] hover:bg-[#0A42B8]/10 cursor-pointer shrink-0"
              >
                <Pencil className="w-3 h-3" />
              </button>
            </div>
          )}
          <div className="mt-2.5 h-[1px] w-10 bg-[#0A42B8]/70" aria-hidden="true" />
        </div>

        {/* Center-Left: Strong-Rhythm Slanted Shippori Mincho Hero Quote (Click -> Unfolding Paper Intro) */}
        <div className="my-10 lg:my-0 flex flex-col items-start">
          <button
            type="button"
            onClick={() => setIntroOpen(true)}
            aria-haspopup="dialog"
            aria-label="汚れつちまつた悲しみに 今日も小雪の降りかかる — 클릭하여 자기소개 펼치기"
            className="group relative text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A42B8] focus-visible:ring-offset-4 focus-visible:ring-offset-[#F4F6F9] transition-transform duration-500 ease-out hover:-translate-y-0.5 active:translate-y-0"
          >
            <div className="editorial-title-slant font-shippori font-extrabold text-[#0E1015] leading-[1.12] tracking-[-0.03em]">
              {/* Line 1: subtle small hiragana + dramatically oversized cobalt 悲しみ + small に */}
              <span className="block whitespace-nowrap">
                <span className="text-[clamp(1.15rem,2.05vw,1.9rem)] font-bold align-baseline text-[#0E1015]/92">
                  汚れつちまつた
                </span>
                <span className="inline-block text-[clamp(2.35rem,4.55vw,4.15rem)] text-[#0A42B8] mx-[0.06em] -translate-y-[0.03em] leading-none">
                  悲しみ
                </span>
                <span className="text-[clamp(1.1rem,1.9vw,1.75rem)] font-bold align-baseline text-[#0E1015]/92">
                  に
                </span>
              </span>

              {/* Line 2: subtle small 今日も + oversized 小雪 with sleek bottom-60% yellow highlight + small の降りかかる */}
              <span className="block whitespace-nowrap mt-2 sm:mt-2.5 pl-4 sm:pl-7">
                <span className="text-[clamp(1.15rem,2.05vw,1.9rem)] font-bold align-baseline text-[#0E1015]/92">
                  今日も
                </span>
                <span className="relative inline-block mx-[0.09em] px-1 -translate-y-[0.03em] leading-none">
                  {/* Sleek muted yellow highlighter bar covering only the bottom ~60% of 小雪 */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-x-[3px] top-[40%] bottom-[3%] bg-[#F2D15B]/92 -rotate-[1deg] transition-transform duration-300 group-hover:scale-x-[1.04]"
                  />
                  <span className="relative text-[clamp(2.3rem,4.4vw,4rem)] text-[#0E1015] leading-none">
                    小雪
                  </span>
                </span>
                <span className="text-[clamp(1.08rem,1.85vw,1.72rem)] font-bold align-baseline text-[#0E1015]/92">
                  の降りかかる
                </span>
              </span>
            </div>

            {/* Thin vertical editorial hairline + discreet click cue */}
            <div className="mt-6 pl-5 sm:pl-9 flex items-center gap-3.5">
              <span
                aria-hidden="true"
                className="inline-block w-px h-8 bg-[#0E1015]/55 group-hover:bg-[#0A42B8] group-hover:h-10 transition-all duration-300"
              />
              <div className="leading-snug">
                <span className="block font-cormorant italic font-semibold text-[15px] tracking-[0.06em] text-[#0A42B8] group-hover:translate-x-0.5 transition-transform">
                  Open Profile Dossier
                </span>
                <span className="block font-inter text-[10.5px] tracking-[0.06em] text-[#0E1015]/58">
                  클릭하여 자기소개 종이 펼치기
                </span>
              </div>
            </div>
          </button>
        </div>

        {/* Bottom-Left: Authentic Libre Barcode 39 + Quiet Controls */}
        <div className="flex flex-wrap items-end justify-between gap-4 pt-2">
          <div className="flex items-end gap-3.5">
            <div className="flex flex-col">
              <span className="font-barcode text-[38px] sm:text-[46px] leading-[0.72] text-[#0E1015] select-none tracking-[0.02em]">
                *BIANCO01*
              </span>
              <span className="mt-1 font-inter text-[9px] font-semibold tracking-[0.26em] text-[#0E1015]/52 uppercase">
                NO.001 · EDITION
              </span>
            </div>
            <span aria-hidden="true" className="hidden sm:block w-px h-8 bg-[#0E1015]/25 mb-1" />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSlotEditTrayOpen((v) => !v)}
              aria-expanded={slotEditTrayOpen}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-inter text-[10.5px] font-semibold tracking-[0.06em] border cursor-pointer transition-all ${
                slotEditTrayOpen
                  ? 'bg-[#0A42B8] border-[#0A42B8] text-[#F4F6F9]'
                  : 'bg-[#F4F6F9]/92 border-[#0E1015]/28 text-[#0E1015] hover:border-[#0A42B8] hover:text-[#0A42B8]'
              }`}
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>콜라주 사진</span>
            </button>

            <button
              type="button"
              onClick={() => setMiniGameOpen((v) => !v)}
              aria-expanded={miniGameOpen}
              aria-controls="y2k-minigame-window"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-inter text-[10.5px] font-semibold tracking-[0.08em] uppercase border cursor-pointer transition-all ${
                miniGameOpen
                  ? 'bg-[#0E1015] border-[#0E1015] text-[#F2D15B]'
                  : 'bg-[#F4F6F9]/92 border-[#0E1015]/28 text-[#0E1015] hover:bg-[#0E1015] hover:text-[#F4F6F9]'
              }`}
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>{miniGameOpen ? 'CLOSE' : 'MINI GAME'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ===== MOBILE / TABLET COLLAGE STACK (< lg) ===== */}
      <div className="lg:hidden relative z-10 w-full px-6 pb-16 pt-4 flex items-center justify-center min-h-[420px] sm:min-h-[500px]">
        <div
          style={{ transform: 'rotate(3deg)' }}
          className="relative w-[82%] max-w-[460px] aspect-[4/3.1] bg-white p-2.5 pb-7 editorial-polaroid-shadow z-[12]"
        >
          <EditorialCollageSlot
            customUrl={customUrls.mainPolaroid ?? null}
            defaultSrc={NIGHT_SEA_SRC}
            alt="메인 폴라로이드 사진"
            slotLabel="큰 폴라로이드"
            placeholderCode="PLATE 01"
            objectFit="cover"
            imgClassName="editorial-night-blue-grade"
            onUploadFile={(f) => handleUploadSlot('mainPolaroid', f)}
            onReset={() => handleResetSlot('mainPolaroid')}
            className="w-full h-full bg-[#0A255E]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none select-none absolute bottom-1.5 right-3 font-cormorant italic text-[11px] tracking-[0.06em] text-[#0E1015]/50"
          >
            No. 01 — Nocturne Sea
          </span>
        </div>

        <div
          style={{ transform: 'rotate(-4deg)' }}
          className="absolute left-5 sm:left-12 bottom-10 w-[34%] max-w-[190px] aspect-[3/3.65] bg-white p-2 pb-6 editorial-polaroid-shadow-front z-[15]"
        >
          <EditorialCollageSlot
            customUrl={customUrls.subPolaroid ?? null}
            defaultSrc={NIGHT_SEA_SRC}
            alt="윤슬 서브 폴라로이드 사진"
            slotLabel="작은 폴라로이드"
            placeholderCode="PLATE 02"
            objectFit="cover"
            imgStyle={
              customUrls.subPolaroid
                ? undefined
                : {
                    objectPosition: '58% 48%',
                    transform: 'scale(1.85)',
                    transformOrigin: '58% 48%',
                  }
            }
            imgClassName={customUrls.subPolaroid ? '' : 'editorial-ripple-duotone'}
            onUploadFile={(f) => handleUploadSlot('subPolaroid', f)}
            onReset={() => handleResetSlot('subPolaroid')}
            className="w-full h-full bg-[#0A42B8]"
          />
        </div>

        <div
          style={{ transform: 'rotate(-5deg)' }}
          className={`absolute top-0 left-[14%] w-[56%] max-w-[320px] aspect-[1.06/1] z-[20] ${
            whaleUseMultiply ? 'mix-blend-multiply' : ''
          }`}
        >
          <EditorialCollageSlot
            customUrl={customUrls.whale ?? null}
            defaultSrc={WHALE_ART_SRC}
            alt="고래 콜라주 오브제"
            slotLabel="고래 PNG"
            placeholderCode="OBJECT 03"
            objectFit="contain"
            onAlphaDetected={setWhaleHasAlpha}
            imgClassName={
              whaleUseMultiply ? 'editorial-whale-multiply' : 'editorial-whale-alpha-shadow'
            }
            onUploadFile={(f) => handleUploadSlot('whale', f)}
            onReset={() => handleResetSlot('whale')}
            className="w-full h-full"
          />
        </div>

        <div
          style={{ transform: 'rotate(-4deg)' }}
          className={`absolute bottom-2 right-2 sm:right-6 w-[36%] max-w-[195px] aspect-square z-[18] ${
            moonUseScreen ? 'mix-blend-screen' : ''
          }`}
        >
          <EditorialCollageSlot
            customUrl={customUrls.moon ?? null}
            defaultSrc={MOON_INK_SRC}
            alt="달 콜라주 오브제"
            slotLabel="달 PNG"
            placeholderCode="OBJECT 04"
            objectFit="contain"
            darkControls
            onAlphaDetected={setMoonHasAlpha}
            imgClassName={
              moonUseScreen
                ? 'editorial-moon-screen opacity-95'
                : 'drop-shadow-[0_12px_20px_rgba(0,0,0,0.45)]'
            }
            onUploadFile={(f) => handleUploadSlot('moon', f)}
            onReset={() => handleResetSlot('moon')}
            className="w-full h-full"
          />
        </div>
      </div>

      {/* ===== Compact Popover Tray for Easy 1-Click Upload / Reset of All 4 Collage Slots ===== */}
      {slotEditTrayOpen && (
        <div
          role="dialog"
          aria-label="콜라주 이미지 4개 관리"
          className="fixed bottom-16 left-5 sm:left-10 z-40 w-[300px] sm:w-[340px] bg-[#F4F6F9]/98 border border-[#0E1015]/28 shadow-[10px_14px_34px_rgba(14,16,21,0.24)] p-3.5 text-[#0E1015]"
        >
          <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-[#0E1015]/15">
            <div>
              <span className="block font-inter text-[9px] font-bold tracking-[0.2em] text-[#0A42B8] uppercase">
                COLLAGE SLOTS · INDEXEDDB
              </span>
              <h3 className="font-shippori text-sm font-bold">
                이미지 4개 직접 교체
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSlotEditTrayOpen(false)}
              className="p-1 text-[#0E1015]/65 hover:text-[#0A42B8] cursor-pointer"
              aria-label="닫기"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <ul className="space-y-2 text-[11.5px] font-inter">
            {(
              [
                ['mainPolaroid', '01. 큰 폴라로이드 (바다/밤하늘)'],
                ['subPolaroid', '02. 작은 폴라로이드 (윤슬/물결)'],
                ['whale', '03. 고래 오브제 (PNG 권장)'],
                ['moon', '04. 달 오브제 (PNG 권장)'],
              ] as [CollageSlotKey, string][]
            ).map(([key, label]) => {
              const hasCustom = Boolean(customUrls[key]);
              return (
                <li
                  key={key}
                  className="flex items-center justify-between gap-2 py-1 border-b border-dotted border-[#0E1015]/15 last:border-b-0"
                >
                  <span className="truncate font-medium text-[#0E1015]/90">{label}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <label className="px-2 py-0.5 bg-[#0E1015] text-[#F4F6F9] hover:bg-[#0A42B8] text-[10px] font-semibold cursor-pointer transition-colors">
                      {hasCustom ? '교체' : '업로드'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                        className="hidden"
                        onChange={(e) => {
                          quickUploadSlot(key, e).catch(() => {});
                        }}
                      />
                    </label>
                    {hasCustom && (
                      <button
                        type="button"
                        onClick={() => handleResetSlot(key)}
                        className="px-1.5 py-0.5 border border-[#0E1015]/25 text-[#0E1015]/75 hover:border-[#0A42B8] hover:text-[#0A42B8] text-[10px] cursor-pointer"
                      >
                        복원
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-2.5 text-[10px] text-[#0E1015]/58 leading-snug">
            각 이미지 위로 마우스를 올리거나 파일을 드래그·Ctrl+V 붙여넣기해도 바로 교체됩니다.
          </p>
        </div>
      )}

      {/* ===== Y2K Minihompy-Style Mini-Game Window with Pixel Idle Game (intact) ===== */}
      {miniGameOpen && (
        <div
          id="y2k-minigame-window"
          role="dialog"
          aria-label="미니게임 창"
          className="fixed sm:absolute inset-3 sm:inset-auto sm:top-16 sm:right-6 z-40 sm:w-[376px] sm:h-[620px] sm:max-h-[calc(100vh-5rem)] flex flex-col bg-[#F6F2E8] text-[#2E4664] border-2 border-[#0E1015] shadow-[8px_8px_0_rgba(14,16,21,0.34)] overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#0A42B8] text-white border-b-2 border-[#0E1015] select-none shrink-0">
            <div className="flex items-center gap-1.5 font-pixel text-[10px] tracking-[0.04em] truncate">
              <Gamepad2 className="w-3 h-3 shrink-0" />
              <span>STAR_JOURNEY.EXE</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setMiniGameOpen(false)}
                aria-label="최소화"
                className="w-4 h-4 flex items-center justify-center bg-white text-[#0E1015] border border-[#0E1015] hover:bg-[#DCEAF7] cursor-pointer"
              >
                <Minus className="w-2.5 h-2.5" />
              </button>
              <span
                aria-hidden="true"
                className="w-4 h-4 flex items-center justify-center bg-white text-[#0E1015] border border-[#0E1015] opacity-65"
              >
                <Square className="w-2 h-2" />
              </span>
              <button
                type="button"
                onClick={() => setMiniGameOpen(false)}
                aria-label="미니게임 창 닫기"
                className="w-4 h-4 flex items-center justify-center bg-white text-[#0E1015] border border-[#0E1015] hover:bg-[#0E1015] hover:text-white cursor-pointer transition-colors"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 flex">
            <StarJourneyGame />
          </div>
        </div>
      )}

      {/* Unfolding Creased Paper Self-Intro Modal (preserved intact) */}
      <UnfoldingIntroModal
        open={introOpen}
        onClose={() => setIntroOpen(false)}
        homeProfile={homeProfile}
        onUpdateHomeProfile={onUpdateHomeProfile}
      />
    </section>
  );
};
