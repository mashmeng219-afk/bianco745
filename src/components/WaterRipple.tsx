import React, { useEffect, useRef } from 'react';

interface Ripple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  lineWidth: number;
  speed: number;
  arcOffset: number;
}

interface CausticFleck {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

const FRAME_INTERVAL_MS = 1000 / 30; // Cap rendering at 30fps
const globalRipples: Ripple[] = [];
const globalFlecks: CausticFleck[] = [];
let wakeLoopCallback: (() => void) | null = null;

function notifyWake() {
  wakeLoopCallback?.();
}

function createFleckSprite(isLight: boolean): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const size = 24;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const c = canvas.getContext('2d');
  if (!c) return null;
  const half = size / 2;
  const grad = c.createRadialGradient(half, half, 0, half, half, half);
  if (isLight) {
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.65)');
    grad.addColorStop(0.5, 'rgba(92, 134, 214, 0.24)');
    grad.addColorStop(1, 'rgba(92, 134, 214, 0)');
  } else {
    grad.addColorStop(0, 'rgba(216, 238, 255, 0.48)');
    grad.addColorStop(0.5, 'rgba(92, 164, 255, 0.2)');
    grad.addColorStop(1, 'rgba(5, 10, 20, 0)');
  }
  c.fillStyle = grad;
  c.fillRect(0, 0, size, size);
  return canvas;
}

/**
 * Triggers a calm luminous water-ripple & caustic burst at any viewport coordinate
 * (used for clicks and the Character -> Pair Detail View transition).
 */
export function triggerWaterWave(x: number, y: number, strong = false) {
  if (typeof window === 'undefined') return;
  if (typeof document !== 'undefined' && document.hidden) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Velocities scaled for 30fps cadence so visual feel stays identical
  if (strong) {
    globalRipples.push(
      {
        x,
        y,
        r: 10,
        maxR: Math.max(window.innerWidth, window.innerHeight) * 0.76,
        alpha: 0.54,
        lineWidth: 2.2,
        speed: 24,
        arcOffset: 0,
      },
      {
        x,
        y,
        r: 3,
        maxR: Math.max(window.innerWidth, window.innerHeight) * 0.58,
        alpha: 0.38,
        lineWidth: 1.35,
        speed: 17,
        arcOffset: 1.2,
      },
      {
        x,
        y,
        r: 1,
        maxR: Math.max(window.innerWidth, window.innerHeight) * 0.4,
        alpha: 0.28,
        lineWidth: 0.9,
        speed: 13,
        arcOffset: 2.6,
      }
    );
    for (let i = 0; i < 12; i++) {
      const ang = (Math.PI * 2 * i) / 12 + (i % 2) * 0.14;
      const spd = 2.8 + (i % 3) * 1.4;
      globalFlecks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0,
        maxLife: 24 + (i % 4) * 5,
        size: 1.4 + (i % 3) * 0.65,
      });
    }
  } else {
    globalRipples.push(
      {
        x,
        y,
        r: 5,
        maxR: 165,
        alpha: 0.44,
        lineWidth: 1.45,
        speed: 7.2,
        arcOffset: Math.random() * Math.PI,
      },
      {
        x,
        y,
        r: 2,
        maxR: 112,
        alpha: 0.28,
        lineWidth: 0.9,
        speed: 5.2,
        arcOffset: Math.random() * Math.PI,
      }
    );
  }

  notifyWake();
}

/**
 * Lightweight full-viewport canvas water-ripple pass:
 * - Capped at DPR <= 1.25 (1.0 on narrow mobile viewports)
 * - Throttled to 30fps
 * - Stops rAF completely when idle or when the tab is hidden
 * - Uses pre-rendered radial sprites instead of per-frame createRadialGradient
 */
interface WaterRippleProps {
  tone?: 'light' | 'dark';
}

export const WaterRipple: React.FC<WaterRippleProps> = ({ tone = 'dark' }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const toneRef = useRef<'light' | 'dark'>(tone);

  useEffect(() => {
    toneRef.current = tone;
  }, [tone]);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const lightSprite = createFleckSprite(true);
    const darkSprite = createFleckSprite(false);

    let viewW = window.innerWidth;
    let viewH = window.innerHeight;
    let dpr = 1;
    const resize = () => {
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      dpr = viewW < 768 ? 1 : Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.max(1, Math.round(viewW * dpr));
      canvas.height = Math.max(1, Math.round(viewH * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    let rafId = 0;
    let running = false;
    let lastRenderTime = 0;
    let lastX = -999;
    let lastY = -999;
    let lastMoveTime = 0;

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      running = false;
    };

    const render = (now: number) => {
      if (document.hidden) {
        stopLoop();
        return;
      }

      if (globalRipples.length === 0 && globalFlecks.length === 0) {
        ctx.clearRect(0, 0, viewW, viewH);
        stopLoop();
        return;
      }

      if (now - lastRenderTime < FRAME_INTERVAL_MS) {
        rafId = requestAnimationFrame(render);
        return;
      }
      lastRenderTime = now;

      const isLight = toneRef.current === 'light';
      ctx.clearRect(0, 0, viewW, viewH);
      ctx.save();
      ctx.globalCompositeOperation = isLight ? 'source-over' : 'screen';

      for (let i = globalRipples.length - 1; i >= 0; i--) {
        const rip = globalRipples[i];
        rip.r += rip.speed;
        const progress = rip.r / rip.maxR;
        if (progress >= 1) {
          globalRipples.splice(i, 1);
          continue;
        }
        const a = rip.alpha * (1 - progress) * (1 - progress * 0.36);

        ctx.beginPath();
        ctx.arc(rip.x, rip.y, rip.r, 0, Math.PI * 2);
        ctx.strokeStyle = isLight
          ? `rgba(68, 108, 190, ${(a * 0.62).toFixed(3)})`
          : `rgba(92, 164, 255, ${a.toFixed(3)})`;
        ctx.lineWidth = Math.max(0.45, rip.lineWidth * (1 - progress * 0.55));
        ctx.stroke();

        if (rip.r > 14) {
          ctx.beginPath();
          ctx.arc(
            rip.x,
            rip.y,
            rip.r * 0.96,
            rip.arcOffset - 0.85,
            rip.arcOffset + 0.55
          );
          ctx.strokeStyle = isLight
            ? `rgba(255, 255, 255, ${(a * 0.85).toFixed(3)})`
            : `rgba(214, 238, 255, ${(a * 0.65).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.4, rip.lineWidth * 0.85);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(rip.x, rip.y, rip.r * 0.72, 0, Math.PI * 2);
          ctx.strokeStyle = isLight
            ? `rgba(116, 156, 228, ${(a * 0.34).toFixed(3)})`
            : `rgba(59, 130, 246, ${(a * 0.38).toFixed(3)})`;
          ctx.lineWidth = 0.55;
          ctx.stroke();
        }
      }

      const sprite = isLight ? lightSprite : darkSprite;
      for (let i = globalFlecks.length - 1; i >= 0; i--) {
        const f = globalFlecks[i];
        f.life += 1;
        if (f.life >= f.maxLife) {
          globalFlecks.splice(i, 1);
          continue;
        }
        f.x += f.vx;
        f.y += f.vy;
        const p = 1 - f.life / f.maxLife;
        const radius = f.size * 3.6;
        if (sprite) {
          ctx.globalAlpha = p;
          ctx.drawImage(sprite, f.x - radius, f.y - radius, radius * 2, radius * 2);
        } else {
          ctx.globalAlpha = p * 0.45;
          ctx.fillStyle = isLight ? '#5C86D6' : '#8CC8FF';
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    const startLoop = () => {
      if (running || document.hidden) return;
      if (globalRipples.length === 0 && globalFlecks.length === 0) return;
      running = true;
      lastRenderTime = 0;
      rafId = requestAnimationFrame(render);
    };

    wakeLoopCallback = startLoop;

    const onMove = (e: PointerEvent) => {
      if (document.hidden) return;
      const now = performance.now();
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      const dist = Math.hypot(dx, dy);
      if (dist > 32 && now - lastMoveTime > 72) {
        lastX = e.clientX;
        lastY = e.clientY;
        lastMoveTime = now;
        globalRipples.push({
          x: e.clientX,
          y: e.clientY,
          r: 4,
          maxR: 72 + Math.min(dist * 0.45, 48),
          alpha: 0.25,
          lineWidth: 1.05,
          speed: 3.4,
          arcOffset: Math.atan2(dy, dx),
        });
        if (Math.random() > 0.5) {
          globalFlecks.push({
            x: e.clientX,
            y: e.clientY,
            vx: -dx * 0.02 + (Math.random() - 0.5) * 0.7,
            vy: -0.6 - Math.random() * 0.7,
            life: 0,
            maxLife: 18,
            size: 1 + Math.random() * 1.1,
          });
        }
        if (globalRipples.length > 28) {
          globalRipples.splice(0, globalRipples.length - 28);
        }
        if (globalFlecks.length > 32) {
          globalFlecks.splice(0, globalFlecks.length - 32);
        }
        startLoop();
      }
    };

    const onDown = (e: PointerEvent) => {
      triggerWaterWave(e.clientX, e.clientY, false);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    startLoop();

    return () => {
      if (wakeLoopCallback === startLoop) wakeLoopCallback = null;
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      stopLoop();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-[110]"
    />
  );
};
