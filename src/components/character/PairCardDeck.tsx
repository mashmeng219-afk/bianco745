import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { CharacterProfile, ImageSlotValue } from '../../types';
import { useResolvedImageUrl } from '../ImageSlot';
import {
  CardFrontFrameSvg,
  PairCardBackArt,
  TwinSilhouetteSvg,
} from './CharacterOrnaments';

interface PairCardDeckProps {
  profiles: CharacterProfile[];
  onSelectPair: (profileId: string) => void;
  onAddCharacter: () => void;
}

function asSlot(
  assetId: string | null | undefined,
  alt: string
): ImageSlotValue | undefined {
  if (!assetId) return undefined;
  return { assetId, alt };
}

function getDisplayPairName(p: CharacterProfile): string {
  const label = p.pairLabel?.trim();
  if (label) return label;
  const a = p.name?.trim();
  const b = p.partner?.name?.trim();
  if (a && b) return `${a} & ${b}`;
  if (a) return a;
  if (b) return b;
  return '미입력';
}

/** Checks quickly whether a resolved image actually contains transparent pixels so silhouettes never render as solid boxes. */
function useHasAlphaChannel(url: string | null | undefined): boolean {
  const [hasAlpha, setHasAlpha] = useState(false);

  useEffect(() => {
    if (!url) {
      setHasAlpha(false);
      return;
    }
    let alive = true;
    const img = new Image();
    img.onload = () => {
      if (!alive) return;
      try {
        const w = 32;
        const h = Math.max(1, Math.round((img.naturalHeight / Math.max(1, img.naturalWidth)) * w));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = Math.min(64, h);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setHasAlpha(false);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let transparentCount = 0;
        for (let i = 3; i < data.length; i += 4) {
          if (data[i] < 200) transparentCount += 1;
        }
        setHasAlpha(transparentCount > canvas.width * canvas.height * 0.08);
      } catch {
        setHasAlpha(false);
      }
    };
    img.onerror = () => {
      if (alive) setHasAlpha(false);
    };
    img.src = url;
    return () => {
      alive = false;
    };
  }, [url]);

  return hasAlpha;
}

interface CardFrontFaceProps {
  profile: CharacterProfile;
}

const CardFrontFace: React.FC<CardFrontFaceProps> = ({ profile }) => {
  const partner = profile.partner;
  const slotA = useMemo(
    () => asSlot(profile.fullBodyAssetId, profile.name || 'A'),
    [profile.fullBodyAssetId, profile.name]
  );
  const slotB = useMemo(
    () => asSlot(partner?.fullBodyAssetId, partner?.name || 'B'),
    [partner?.fullBodyAssetId, partner?.name]
  );
  const urlA = useResolvedImageUrl(slotA);
  const urlB = useResolvedImageUrl(slotB);
  const alphaA = useHasAlphaChannel(urlA);
  const alphaB = useHasAlphaChannel(urlB);

  const pairTitle = getDisplayPairName(profile);
  const nameA = profile.name?.trim() || '미입력';
  const nameB = partner ? partner.name?.trim() || '미입력' : null;
  const useRealSilhouettes = Boolean((urlA && alphaA) || (urlB && alphaB));

  return (
    <div className="relative w-full h-full rounded-[14px] bg-[#090D16] overflow-hidden select-none shadow-[0_24px_60px_rgba(0,0,0,0.82),0_0_24px_rgba(70,128,255,0.22)]">
      {/* Subtle cobalt depth glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 75% 58% at 50% 48%, rgba(70,128,255,0.22) 0%, rgba(9,13,22,0.92) 76%)',
        }}
      />

      {/* Engraved coral / shell / nautical chart border frame */}
      <CardFrontFrameSvg className="absolute inset-0 z-10" />

      {/* Top banner: real pair name */}
      <div className="absolute top-[25px] left-[22px] right-[22px] h-[32px] z-20 flex items-center justify-center px-2">
        <span className="font-editorial text-[14px] sm:text-[15px] tracking-[0.06em] text-[#F5F5F2] truncate text-center leading-none">
          {pairTitle}
        </span>
      </div>

      {/* Center medallion: both characters' silhouettes */}
      <div className="absolute top-[64px] bottom-[68px] left-[20px] right-[20px] z-10 flex items-end justify-center overflow-hidden">
        {useRealSilhouettes ? (
          <div
            className={`w-full h-full grid ${
              partner ? 'grid-cols-2 gap-0.5' : 'grid-cols-1'
            } items-end justify-items-center pb-2`}
          >
            {/* Silhouette A */}
            <div className="relative w-full h-full flex items-end justify-center">
              {urlA && alphaA ? (
                <img
                  src={urlA}
                  alt=""
                  aria-hidden="true"
                  className="max-h-[96%] max-w-full object-contain object-bottom char-card-silhouette-blue"
                />
              ) : (
                <TwinSilhouetteSvg hasRight={false} className="w-full h-[90%] opacity-80" />
              )}
            </div>

            {/* Silhouette B */}
            {partner && (
              <div className="relative w-full h-full flex items-end justify-center">
                {urlB && alphaB ? (
                  <img
                    src={urlB}
                    alt=""
                    aria-hidden="true"
                    className="max-h-[96%] max-w-full object-contain object-bottom char-card-silhouette-ice"
                  />
                ) : (
                  <TwinSilhouetteSvg hasRight={false} className="w-full h-[90%] opacity-65" />
                )}
              </div>
            )}
          </div>
        ) : (
          <TwinSilhouetteSvg
            hasRight={Boolean(partner)}
            className="w-[88%] h-[92%] mb-1"
          />
        )}
      </div>

      {/* Bottom archival metadata bar */}
      <div className="absolute bottom-[23px] left-[24px] right-[24px] h-[36px] z-20 flex items-center justify-between gap-2 px-1.5">
        <span className="font-mono text-[9.5px] tracking-[0.16em] text-[#7AA7FF] shrink-0">
          {profile.code || '#001'}
        </span>
        <span className="h-px flex-1 bg-[#4680FF]/35" />
        <span className="font-editorial text-[11px] text-[#DCEBFF]/90 truncate max-w-[140px]">
          {nameB ? `${nameA} · ${nameB}` : nameA}
        </span>
      </div>
    </div>
  );
};

interface CardSpec {
  key: string;
  isReal: boolean;
  profile?: CharacterProfile;
  laneX: number; // % from left
  startY: number; // -0.25 .. 1.05 viewport height ratio
  speed: number; // vh ratio per second
  baseZ: number; // px depth
  rotX: number;
  rotY: number;
  rotZ: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  scale: number;
  opacity: number;
}

function buildDeckSpecs(profiles: CharacterProfile[], isMobile: boolean): CardSpec[] {
  const realCount = profiles.length;
  const minTotal = isMobile ? 4 : 7;
  const decorativeCount = Math.max(0, minTotal - realCount);

  // Hand-crafted staggered composition echoing cascading deep-sea plates
  const slots = isMobile
    ? [
        { laneX: 50, startY: 0.14, baseZ: 40, scale: 0.94 },
        { laneX: 28, startY: 0.44, baseZ: -20, scale: 0.84 },
        { laneX: 72, startY: 0.66, baseZ: -55, scale: 0.8 },
        { laneX: 48, startY: 0.88, baseZ: -110, scale: 0.74 },
      ]
    : [
        { laneX: 54, startY: 0.08, baseZ: 60, scale: 1.0 },
        { laneX: 31, startY: 0.34, baseZ: -20, scale: 0.92 },
        { laneX: 68, startY: 0.48, baseZ: 15, scale: 0.96 },
        { laneX: 48, startY: 0.72, baseZ: -75, scale: 0.86 },
        { laneX: 20, startY: 0.66, baseZ: -140, scale: 0.76 },
        { laneX: 79, startY: 0.18, baseZ: -120, scale: 0.78 },
        { laneX: 40, startY: -0.14, baseZ: -165, scale: 0.74 },
      ];

  const items: CardSpec[] = [];

  profiles.forEach((profile, idx) => {
    const slot = slots[idx % slots.length];
    const rowShift = Math.floor(idx / slots.length) * 0.16;
    items.push({
      key: `real-${profile.id}`,
      isReal: true,
      profile,
      laneX: slot.laneX + ((idx % 3) - 1) * (isMobile ? 2 : 3),
      startY: ((slot.startY + rowShift + 0.3) % 1.25) - 0.2,
      speed: isMobile ? 0.032 + (idx % 3) * 0.008 : 0.04 + (idx % 4) * 0.009,
      baseZ: slot.baseZ,
      rotX: isMobile ? 16 + (idx % 3) * 8 : 26 + (idx % 3) * 14,
      rotY: isMobile ? -18 + (idx % 2) * 34 : -26 + (idx % 2) * 52,
      rotZ: -12 + ((idx * 11) % 24),
      spinX: isMobile ? (idx % 2 === 0 ? 5 : -4) : idx % 2 === 0 ? 9 : -8,
      spinY: isMobile ? (idx % 2 === 0 ? 11 : -10) : idx % 2 === 0 ? 20 : -18,
      spinZ: isMobile ? (idx % 2 === 0 ? 2.5 : -2.5) : idx % 2 === 0 ? 5 : -4,
      scale: slot.scale,
      opacity: 1,
    });
  });

  for (let i = 0; i < decorativeCount; i++) {
    const slotIdx = (realCount + i) % slots.length;
    const slot = slots[slotIdx];
    items.push({
      key: `deco-${i}`,
      isReal: false,
      laneX: slot.laneX,
      startY: slot.startY,
      speed: isMobile ? 0.028 + (i % 3) * 0.007 : 0.036 + (i % 3) * 0.01,
      baseZ: slot.baseZ - 65,
      rotX: isMobile ? 34 + (i % 2) * 18 : 44 + (i % 2) * 20,
      rotY: 162 + (i % 3) * 14, // predominantly back-facing
      rotZ: -14 + i * 9,
      spinX: isMobile ? 4 : 7,
      spinY: isMobile ? (i % 2 === 0 ? 8 : -7) : i % 2 === 0 ? 14 : -12,
      spinZ: i % 2 === 0 ? 3 : -3,
      scale: Math.max(0.68, slot.scale - 0.1),
      opacity: isMobile ? 0.34 : 0.42 - (i % 2) * 0.08,
    });
  }

  return items;
}

/**
 * Full-viewport 3D falling card deck for the CHARACTERS screen:
 * - Obsidian black field with #4680FF dashed circles, nautical route lines & tiny record micro-labels
 * - Each real pair is an interactive tumbling card; dimmed back-facing filler cards decorate empty space
 * - Hover pauses a card's fall and turns it upright to face forward
 * - Clicking flies the card to center, flips it 180°, and opens the pair detail dossier
 * - Mobile reduces card count & spin; prefers-reduced-motion aligns cards cleanly in a static grid
 */
export const PairCardDeck: React.FC<PairCardDeckProps> = ({
  profiles,
  onSelectPair,
  onAddCharacter,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const hoveredKeyRef = useRef<string | null>(null);
  const flipKeyRef = useRef<string | null>(null);
  const flipStartRef = useRef<number>(0);
  const flipStartRyRef = useRef<number>(0);

  const [isMobile, setIsMobile] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [flippingKey, setFlippingKey] = useState<string | null>(null);

  useEffect(() => {
    const mqMobile = window.matchMedia('(max-width: 640px)');
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      setIsMobile(mqMobile.matches);
      setReducedMotion(mqMotion.matches);
    };
    sync();
    mqMobile.addEventListener('change', sync);
    mqMotion.addEventListener('change', sync);
    return () => {
      mqMobile.removeEventListener('change', sync);
      mqMotion.removeEventListener('change', sync);
    };
  }, []);

  const specs = useMemo(
    () => buildDeckSpecs(profiles, isMobile),
    [profiles, isMobile]
  );

  // Runtime mutable animation state stored in ref (zero React re-renders per frame!)
  const physicsRef = useRef<
    Record<
      string,
      {
        y: number;
        rx: number;
        ry: number;
        rz: number;
        tx: number;
        tz: number;
        sc: number;
        startedAtX?: number;
        startedAtY?: number;
      }
    >
  >({});

  useEffect(() => {
    if (reducedMotion) return;

    const nextPhys: typeof physicsRef.current = {};
    specs.forEach((s) => {
      nextPhys[s.key] = {
        y: s.startY,
        rx: s.rotX,
        ry: s.rotY,
        rz: s.rotZ,
        tx: s.laneX,
        tz: s.baseZ,
        sc: s.scale,
      };
    });
    physicsRef.current = nextPhys;

    let rafId = 0;
    let lastNow = performance.now();

    const shortestAngleDiff = (target: number, current: number) =>
      ((((target - current + 180) % 360) + 360) % 360) - 180;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001));
      lastNow = now;
      const stageH = stageRef.current?.clientHeight || window.innerHeight - 56;
      const stageW = stageRef.current?.clientWidth || window.innerWidth;

      if (!document.hidden) {
        for (let i = 0; i < specs.length; i++) {
          const s = specs[i];
          const el = cardRefs.current[s.key];
          const st = physicsRef.current[s.key];
          if (!el || !st) continue;

          const isFlipping = flipKeyRef.current === s.key;
          const isHovered = hoveredKeyRef.current === s.key && !isFlipping;

          if (isFlipping) {
            const elapsed = (now - flipStartRef.current) / 680;
            const p = Math.min(1, elapsed);
            // Smooth cubic ease-out for flying forward and flipping 180° from current angle
            const ease = 1 - Math.pow(1 - p, 3);

            const targetX = 50;
            const targetY = 0.5;
            st.tx += (targetX - st.tx) * (0.22 + ease * 0.14);
            st.y += (targetY - st.y) * (0.22 + ease * 0.14);
            st.tz += (240 - st.tz) * 0.2;
            st.sc += (1.22 - st.sc) * 0.2;
            st.rx += shortestAngleDiff(0, st.rx) * 0.24;
            st.rz += shortestAngleDiff(0, st.rz) * 0.24;
            st.ry = flipStartRyRef.current + (180 - flipStartRyRef.current) * ease;
          } else if (isHovered) {
            // Pause falling & smoothly face straight forward
            st.tx += (s.laneX - st.tx) * 0.14;
            st.tz += (130 - st.tz) * 0.16;
            st.sc += (Math.min(1.08, s.scale + 0.14) - st.sc) * 0.16;
            st.rx += shortestAngleDiff(0, st.rx) * 0.16;
            st.ry += shortestAngleDiff(0, st.ry) * 0.16;
            st.rz += shortestAngleDiff(0, st.rz) * 0.16;
            // Gently keep hovered card comfortably inside vertical viewport
            if (st.y < 0.28) st.y += (0.28 - st.y) * 0.08;
            if (st.y > 0.72) st.y += (0.72 - st.y) * 0.08;
          } else {
            // Continuous slow tumbling descent
            st.y += s.speed * dt;
            if (st.y > 1.24) {
              st.y = -0.24;
            }
            st.rx += s.spinX * dt;
            st.ry += s.spinY * dt;
            st.rz += s.spinZ * dt;
            st.tx += (s.laneX - st.tx) * 0.06;
            st.tz += (s.baseZ - st.tz) * 0.08;
            st.sc += (s.scale - st.sc) * 0.08;
          }

          const px = (st.tx / 100) * stageW;
          const py = st.y * stageH;
          el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, ${st.tz.toFixed(1)}px) translate(-50%, -50%) scale(${st.sc.toFixed(3)}) rotateX(${st.rx.toFixed(2)}deg) rotateY(${st.ry.toFixed(2)}deg) rotateZ(${st.rz.toFixed(2)}deg)`;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [specs, reducedMotion]);

  const handleCardClick = (profile: CharacterProfile, key: string) => {
    if (flipKeyRef.current) return;
    if (reducedMotion) {
      onSelectPair(profile.id);
      return;
    }
    const currentRy = physicsRef.current[key]?.ry ?? 0;
    const normalizedRy = ((((currentRy + 180) % 360) + 360) % 360) - 180;
    flipStartRyRef.current = normalizedRy;
    flipKeyRef.current = key;
    flipStartRef.current = performance.now();
    setFlippingKey(key);
    window.setTimeout(() => {
      flipKeyRef.current = null;
      setFlippingKey(null);
      onSelectPair(profile.id);
    }, 640);
  };

  return (
    <section
      aria-label="캐릭터 페어 카드 화면"
      className="relative w-full min-h-[calc(100vh-3.5rem)] lg:h-[calc(100vh-3.5rem)] bg-[#06080D] text-[#F5F5F2] overflow-hidden flex flex-col"
    >
      {/* Subtle deep atmospheric slate radial gradient (obsidian black + faint cobalt dust) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 68% 64% at 50% 48%, rgba(70,128,255,0.12) 0%, rgba(11,15,24,0.45) 48%, rgba(6,8,13,1) 100%)',
        }}
      />

      {/* ===== Fine #4680FF Dashed Circles & Intersecting Nautical Route Lines ===== */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        className="pointer-events-none select-none absolute inset-0 w-full h-full z-0"
      >
        {/* Intersecting dashed cobalt compass orbits */}
        <circle cx="720" cy="240" r="265" stroke="#4680FF" strokeWidth="1.2" strokeOpacity="0.62" strokeDasharray="6 7" />
        <circle cx="670" cy="545" r="245" stroke="#4680FF" strokeWidth="1.15" strokeOpacity="0.54" strokeDasharray="6 7" />
        <circle cx="745" cy="760" r="225" stroke="#4680FF" strokeWidth="1.1" strokeOpacity="0.46" strokeDasharray="5 7" />
        <circle cx="720" cy="450" r="410" stroke="#4680FF" strokeWidth="0.7" strokeOpacity="0.22" strokeDasharray="3 8" />

        {/* Sharp diagonal nautical route / rhumb rays */}
        <line x1="395" y1="0" x2="1080" y2="900" stroke="#4680FF" strokeWidth="0.95" strokeOpacity="0.45" />
        <line x1="0" y1="360" x2="1325" y2="690" stroke="#4680FF" strokeWidth="0.9" strokeOpacity="0.42" />
        <line x1="1325" y1="690" x2="1055" y2="900" stroke="#4680FF" strokeWidth="0.9" strokeOpacity="0.38" />
        <line x1="1440" y1="210" x2="46" y2="900" stroke="#4680FF" strokeWidth="0.85" strokeOpacity="0.34" />

        {/* Tiny route waypoint dots */}
        <circle cx="720" cy="240" r="3" fill="#4680FF" fillOpacity="0.75" />
        <circle cx="670" cy="545" r="3" fill="#4680FF" fillOpacity="0.72" />
        <circle cx="1325" cy="690" r="3.5" fill="#4680FF" fillOpacity="0.85" />
        <circle cx="515" cy="489" r="2.2" fill="#F5F5F2" fillOpacity="0.45" />
      </svg>

      {/* ===== Small Archival Record Micro-Labels (No reference logos/wording) ===== */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none hidden sm:block absolute inset-0 z-[2] font-mono text-[9px] tracking-[0.2em] uppercase text-[#4680FF]/82"
      >
        <div className="absolute top-16 left-6 leading-relaxed">
          <p>PAIR ARCHIVE</p>
          <p className="text-[#F5F5F2]/45">RECORD · {String(profiles.length).padStart(2, '0')}</p>
        </div>
        <div className="absolute top-16 left-[34%] leading-relaxed">
          <p>001—{String(Math.max(1, profiles.length)).padStart(3, '0')}</p>
          <p className="text-[#F5F5F2]/40">DEPTH CHART</p>
        </div>
        <div className="absolute top-16 right-6 text-right leading-relaxed">
          <p>FILE INDEX</p>
          <p className="text-[#F5F5F2]/45">3D PLATE</p>
        </div>

        <div className="absolute top-1/2 -translate-y-1/2 left-6 text-[#4680FF]/70">
          <p>LAT 37°N · LON 127°E</p>
        </div>
        <div className="absolute top-1/2 -translate-y-1/2 right-6 text-right text-[#4680FF]/70">
          <p>SEA RECORD</p>
        </div>

        <div className="absolute bottom-6 left-6 leading-relaxed">
          <p>CHARACTER DOSSIER</p>
          <p className="text-[#F5F5F2]/42">SELECT CARD TO OPEN</p>
        </div>
        <div className="absolute bottom-6 left-[34%] text-[#F5F5F2]/36">
          <p>PAIR COLLECTION</p>
        </div>
        <div className="absolute bottom-6 right-6 text-right leading-relaxed">
          <p>BIANCO ARCHIVE</p>
          <p className="text-[#F5F5F2]/42">BLUE · BLACK</p>
        </div>
      </div>

      {/* ===== Minimal Top Utility Strip ===== */}
      <div className="relative z-30 shrink-0 px-4 sm:px-6 pt-3 pb-1 flex items-center justify-between gap-3">
        <span className="font-mono text-[10px] tracking-[0.22em] text-[#DCEBFF]/80 uppercase">
          PAIR DECK · {profiles.length}
        </span>

        <button
          type="button"
          onClick={onAddCharacter}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[10.5px] font-semibold tracking-[0.06em] bg-[#4680FF] text-[#F5F5F2] hover:bg-[#3369E6] transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>캐릭터 추가</span>
        </button>
      </div>

      {/* ===== Main 3D Falling Cards Stage (OR Aligned Static Grid on Reduced Motion) ===== */}
      {reducedMotion ? (
        <div className="relative z-20 flex-1 overflow-y-auto px-5 sm:px-10 py-8 flex items-center justify-center">
          <div className="w-full max-w-[1160px] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 justify-items-center">
            {profiles.map((profile) => (
              <button
                key={profile.id}
                type="button"
                onClick={() => handleCardClick(profile, `real-${profile.id}`)}
                className="group relative w-[224px] h-[320px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4680FF] rounded-[14px] transition-transform hover:-translate-y-1.5"
              >
                <CardFrontFace profile={profile} />
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div
          ref={stageRef}
          className="relative z-20 flex-1 w-full overflow-hidden char-deck-perspective"
        >
          {specs.map((spec) => {
            const isHovered = hoveredKey === spec.key;
            const isFlipping = flippingKey === spec.key;
            const isDimmedByFlip = flippingKey !== null && !isFlipping;

            const cardW = isMobile ? 196 : 246;
            const cardH = isMobile ? 280 : 350;

            return (
              <div
                key={spec.key}
                ref={(el) => {
                  cardRefs.current[spec.key] = el;
                }}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: `${cardW}px`,
                  height: `${cardH}px`,
                  zIndex: isFlipping ? 50 : isHovered ? 40 : spec.isReal ? 20 : 10,
                  opacity: isDimmedByFlip ? 0.14 : spec.opacity,
                  pointerEvents: spec.isReal ? 'auto' : 'none',
                  transition: 'opacity 0.35s ease',
                  transform: `translate3d(${spec.laneX * 10}px, ${spec.startY * 600}px, ${spec.baseZ}px)`,
                }}
                className="char-deck-card-3d will-change-transform"
              >
                {spec.isReal && spec.profile ? (
                  <button
                    type="button"
                    aria-label={`${getDisplayPairName(spec.profile)} 페어 상세 열기`}
                    onMouseEnter={() => {
                      hoveredKeyRef.current = spec.key;
                      setHoveredKey(spec.key);
                    }}
                    onMouseLeave={() => {
                      if (hoveredKeyRef.current === spec.key) {
                        hoveredKeyRef.current = null;
                        setHoveredKey(null);
                      }
                    }}
                    onFocus={() => {
                      hoveredKeyRef.current = spec.key;
                      setHoveredKey(spec.key);
                    }}
                    onBlur={() => {
                      if (hoveredKeyRef.current === spec.key) {
                        hoveredKeyRef.current = null;
                        setHoveredKey(null);
                      }
                    }}
                    onClick={() => handleCardClick(spec.profile!, spec.key)}
                    className={`relative w-full h-full cursor-pointer char-deck-card-3d focus:outline-none rounded-[14px] ${
                      isHovered
                        ? 'ring-2 ring-[#4680FF] shadow-[0_0_38px_rgba(70,128,255,0.52)]'
                        : ''
                    }`}
                  >
                    {/* Front face */}
                    <div className="char-deck-face absolute inset-0">
                      <CardFrontFace profile={spec.profile} />
                    </div>
                    {/* Back face (revealed during flip-to-detail) */}
                    <div className="char-deck-face char-deck-face-back absolute inset-0 rounded-[14px] bg-[#070B14] overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
                      <PairCardBackArt />
                    </div>
                  </button>
                ) : (
                  <div className="relative w-full h-full char-deck-card-3d">
                    {/* Decorative faded back-facing card (non-clickable) */}
                    <div className="char-deck-face absolute inset-0 rounded-[14px] bg-[#070B14] overflow-hidden border border-[#4680FF]/25">
                      <PairCardBackArt dimmed />
                    </div>
                    <div className="char-deck-face char-deck-face-back absolute inset-0 rounded-[14px] bg-[#070B14] overflow-hidden border border-[#4680FF]/25">
                      <PairCardBackArt dimmed />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
