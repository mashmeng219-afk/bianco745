import React, { useEffect, useState } from 'react';

export const CAT_SPRITE_SRC =
  '/assets/aistudio/e6cb27ea4ea1ee22f3a037241e34a3a9_3c2920e9.jpg';

interface CatLoaderProps {
  variant?: 'fullscreen' | 'overlay' | 'inline';
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  inkColor?: string;
  exiting?: boolean;
  onClick?: () => void;
}

interface SlicedFrameSet {
  frames: string[];
  inkColor: string;
}

const frameCache = new Map<string, string[]>();
const pendingSlices = new Map<string, Promise<string[]>>();

function parseHexColor(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [29, 78, 216]; // #1D4ED8
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/**
 * Slices the user-attached 4-frame black cat silhouette sheet into 4 normalized
 * transparent vintage blueprint-blue PNG data URLs, cached in module memory.
 */
async function sliceRunningCatFrames(inkColor: string): Promise<string[]> {
  const cached = frameCache.get(inkColor);
  if (cached) return cached;

  const existing = pendingSlices.get(inkColor);
  if (existing) return existing;

  const promise = new Promise<string[]>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        const scanCanvas = document.createElement('canvas');
        scanCanvas.width = w;
        scanCanvas.height = h;
        const sCtx = scanCanvas.getContext('2d');
        if (!sCtx) throw new Error('Canvas context unavailable');
        sCtx.drawImage(img, 0, 0);

        const imgData = sCtx.getImageData(0, 0, w, h);
        const data = imgData.data;

        // Detect horizontal segments representing each cat silhouette
        const colHasInk = new Uint8Array(w);
        for (let x = 0; x < w; x++) {
          for (let y = 0; y < h; y++) {
            const idx = (y * w + x) * 4;
            const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
            if (lum < 195 && data[idx + 3] > 30) {
              colHasInk[x] = 1;
              break;
            }
          }
        }

        const segs: { x0: number; x1: number; y0: number; y1: number }[] = [];
        let inSeg = false;
        let x0 = 0;
        for (let x = 0; x < w; x++) {
          if (colHasInk[x] && !inSeg) {
            inSeg = true;
            x0 = x;
          } else if (!colHasInk[x] && inSeg) {
            inSeg = false;
            if (x - x0 > Math.max(18, w * 0.04)) {
              let minY = h;
              let maxY = 0;
              for (let sx = x0; sx < x; sx++) {
                for (let sy = 0; sy < h; sy++) {
                  const idx = (sy * w + sx) * 4;
                  const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
                  if (lum < 195 && data[idx + 3] > 30) {
                    if (sy < minY) minY = sy;
                    if (sy > maxY) maxY = sy;
                  }
                }
              }
              segs.push({ x0, x1: x, y0: minY, y1: maxY });
            }
          }
        }
        if (inSeg && w - x0 > Math.max(18, w * 0.04)) {
          let minY = h;
          let maxY = 0;
          for (let sx = x0; sx < w; sx++) {
            for (let sy = 0; sy < h; sy++) {
              const idx = (sy * w + sx) * 4;
              const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
              if (lum < 195 && data[idx + 3] > 30) {
                if (sy < minY) minY = sy;
                if (sy > maxY) maxY = sy;
              }
            }
          }
          segs.push({ x0, x1: w, y0: minY, y1: maxY });
        }

        // Fall back to equal 4-column quarters if detection yields unexpected count
        const boxes =
          segs.length === 4
            ? segs
            : [0, 1, 2, 3].map((i) => ({
                x0: Math.round((w * i) / 4),
                x1: Math.round((w * (i + 1)) / 4),
                y0: 0,
                y1: h - 1,
              }));

        const maxW = Math.max(...boxes.map((b) => b.x1 - b.x0));
        const maxH = Math.max(...boxes.map((b) => b.y1 - b.y0));
        const outW = Math.ceil(maxW + 12);
        const outH = Math.ceil(maxH + 12);
        const [rT, gT, bT] = parseHexColor(inkColor);

        const outUrls = boxes.map((box) => {
          const bw = box.x1 - box.x0;
          const bh = box.y1 - box.y0;
          const frameCanvas = document.createElement('canvas');
          frameCanvas.width = outW;
          frameCanvas.height = outH;
          const fCtx = frameCanvas.getContext('2d');
          if (!fCtx) return CAT_SPRITE_SRC;

          // Align each cat frame to shared horizontal center & bottom baseline
          const destX = Math.round((outW - bw) / 2);
          const destY = Math.round(outH - bh - 4);
          fCtx.drawImage(img, box.x0, box.y0, bw, bh, destX, destY, bw, bh);

          // Tint dark silhouette pixels into crisp blueprint blue on transparent bg
          const fData = fCtx.getImageData(0, 0, outW, outH);
          const px = fData.data;
          for (let i = 0; i < px.length; i += 4) {
            const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
            if (lum > 230) {
              px[i + 3] = 0;
            } else {
              const alphaNorm = Math.min(1, Math.max(0, (230 - lum) / 145));
              px[i] = rT;
              px[i + 1] = gT;
              px[i + 2] = bT;
              px[i + 3] = Math.round(alphaNorm * 255);
            }
          }
          fCtx.putImageData(fData, 0, 0);
          return frameCanvas.toDataURL('image/png');
        });

        frameCache.set(inkColor, outUrls);
        pendingSlices.delete(inkColor);
        resolve(outUrls);
      } catch (err) {
        pendingSlices.delete(inkColor);
        reject(err);
      }
    };
    img.onerror = (err) => {
      pendingSlices.delete(inkColor);
      reject(err);
    };
    img.src = CAT_SPRITE_SRC;
  });

  pendingSlices.set(inkColor, promise);
  return promise;
}

/** Immediate clean 4-frame inline SVG cat fallback matching the reference poses */
const CatFallbackSvg: React.FC<{ frameIndex: number; color: string }> = ({
  frameIndex,
  color,
}) => {
  const paths = [
    // Frame 0: tucked crouch
    'M22 30 C16 20 15 11 17 7 C19 10 21 19 25 26 C31 23 39 24 44 29 C48 27 53 26 56 23 L56 27 C58 29 58 33 54 34 C49 34 45 36 42 40 L37 47 L34 44 L36 39 L30 43 L26 40 L30 35 C25 36 22 33 22 30 Z',
    // Frame 1: leap launch
    'M20 28 C14 17 15 8 18 5 C19 10 20 19 24 25 C31 24 41 25 46 28 C51 25 56 23 60 20 L60 24 C63 26 63 30 59 32 C54 33 50 37 49 42 L43 45 L41 41 L44 37 C38 36 33 36 28 38 L25 46 L21 44 L22 36 C19 34 18 31 20 28 Z',
    // Frame 2: extended gallop
    'M16 27 C14 18 14 12 16 10 C18 14 20 21 26 24 C34 25 45 25 52 24 L56 22 L56 26 C59 27 60 30 57 32 L61 36 L58 39 L51 35 C46 33 41 33 35 33 C28 34 21 37 15 43 L10 47 L8 44 L14 36 L9 39 L7 36 C11 32 14 29 16 27 Z',
    // Frame 3: landing stretch
    'M22 25 C28 14 33 7 37 6 C35 12 31 20 28 26 C35 28 45 30 52 30 L57 27 L59 31 C62 33 62 37 58 38 L55 38 L61 48 L57 49 L49 38 C43 37 36 35 29 33 C23 36 16 40 11 45 L7 42 C11 36 16 30 22 25 Z',
  ];
  return (
    <svg viewBox="0 0 72 56" className="w-full h-full overflow-visible" aria-hidden="true">
      <path d={paths[frameIndex % 4]} fill={color} />
    </svg>
  );
};

// Subtle natural vertical hop offset per frame (crouch, launch, mid-air stretch, landing)
const FRAME_HOP_PX = [1.5, -2.5, -5.5, -1.5];

/**
 * Unified Global Running Blue Cat Loader.
 * Uses the user-attached 4-frame silhouette sheet tinted into vintage blueprint blue
 * on warm off-white paper (#F7F6F2) with a delicate hand-drawn track line underneath.
 */
export const CatLoader: React.FC<CatLoaderProps> = ({
  variant = 'fullscreen',
  label = 'loading...',
  size = 'md',
  inkColor = '#1D4ED8',
  exiting = false,
  onClick,
}) => {
  const [frameSet, setFrameSet] = useState<SlicedFrameSet | null>(() => {
    const cached = frameCache.get(inkColor);
    return cached ? { frames: cached, inkColor } : null;
  });
  const [frameIdx, setFrameIdx] = useState(0);

  // Load & slice the 4 frames once per ink color
  useEffect(() => {
    let alive = true;
    sliceRunningCatFrames(inkColor)
      .then((frames) => {
        if (!alive) return;
        setFrameSet({ frames, inkColor });
      })
      .catch(() => {
        // Fallback inline SVG remains visible silently
      });
    return () => {
      alive = false;
    };
  }, [inkColor]);

  // Step through the 4 running poses at a crisp editorial pace (~115ms per frame), paused when tab is hidden
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setFrameIdx(2);
      return;
    }
    let timer: number | null = null;
    const start = () => {
      if (timer !== null || document.hidden) return;
      timer = window.setInterval(() => {
        setFrameIdx((prev) => (prev + 1) % 4);
      }, 115);
    };
    const stop = () => {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };
    start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const catWidthClass =
    size === 'sm' ? 'w-[52px] h-[38px]' : size === 'lg' ? 'w-[86px] h-[62px]' : 'w-[74px] h-[54px]';

  const trackWidthClass = size === 'sm' ? 'w-[78px]' : size === 'lg' ? 'w-[126px]' : 'w-[108px]';

  const core = (
    <div className="flex flex-col items-center justify-center select-none pointer-events-none">
      {/* Running blue cat silhouette stage */}
      <div
        className={`relative ${catWidthClass} flex items-end justify-center overflow-visible`}
      >
        <div
          style={{
            transform: `translate3d(0, ${FRAME_HOP_PX[frameIdx]}px, 0)`,
            transition: 'transform 90ms steps(2, end)',
          }}
          className="w-full h-full flex items-end justify-center"
        >
          {frameSet && frameSet.inkColor === inkColor ? (
            <img
              src={frameSet.frames[frameIdx % frameSet.frames.length]}
              alt=""
              draggable={false}
              className="w-full h-full object-contain object-bottom block"
            />
          ) : (
            <CatFallbackSvg frameIndex={frameIdx} color={inkColor} />
          )}
        </div>
      </div>

      {/* Delicate hand-drawn blue dashed/broken horizontal track line */}
      <svg
        viewBox="0 0 120 10"
        preserveAspectRatio="none"
        className={`${trackWidthClass} h-[8px] -mt-0.5 overflow-visible opacity-78`}
        aria-hidden="true"
      >
        <path
          d="M 2 5 Q 32 3.8, 60 5.2 T 118 4.8"
          fill="none"
          stroke={inkColor}
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeDasharray="16 6 5 6"
          className="cat-track-scroll"
        />
      </svg>

      {/* Quiet minimal serif/mono caption */}
      {label && (
        <span
          style={{ color: inkColor }}
          className="mt-2 font-ibm-mono text-[10px] tracking-[0.22em] lowercase opacity-75"
        >
          {label}
        </span>
      )}
    </div>
  );

  if (variant === 'inline') {
    return (
      <div
        role="status"
        aria-label={label || '불러오는 중'}
        className="flex items-center justify-center py-4 px-3"
      >
        {core}
      </div>
    );
  }

  if (variant === 'overlay') {
    return (
      <div
        role="status"
        aria-label={label || '불러오는 중'}
        className={`fixed inset-0 z-[180] bg-[#F7F6F2]/88 backdrop-blur-[3px] flex items-center justify-center ${
          exiting ? 'cat-loader-exit pointer-events-none' : 'cat-loader-enter'
        }`}
      >
        {/* Subtle paper fiber noise matching site background */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.045]"
          style={{ filter: 'url(#global-paper-noise)', backgroundColor: '#7A7265' }}
        />
        <div className="relative z-10">{core}</div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-label={label || 'Bianco 아카이브 불러오는 중'}
      onClick={onClick}
      className={`fixed inset-0 z-[220] bg-[#F7F6F2] flex flex-col items-center justify-center overflow-hidden ${
        onClick ? 'cursor-pointer' : ''
      } ${exiting ? 'cat-loader-exit pointer-events-none' : ''}`}
    >
      {/* Fine off-white paper fiber texture */}
      <svg className="sr-only" aria-hidden="true" width="0" height="0">
        <defs>
          <filter id="cat-loader-paper-grain" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.65"
              numOctaves="3"
              seed="11"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>
      </svg>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.05]"
        style={{ filter: 'url(#cat-loader-paper-grain)', backgroundColor: '#7A7265' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 75% at 50% 50%, rgba(255,255,255,0) 45%, rgba(30,58,138,0.04) 100%)',
        }}
      />
      <div className="relative z-10">{core}</div>
    </div>
  );
};
