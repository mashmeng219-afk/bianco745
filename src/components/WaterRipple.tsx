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

const globalRipples: Ripple[] = [];
const globalFlecks: CausticFleck[] = [];

/**
 * Triggers a calm luminous water-ripple & caustic burst at any viewport coordinate
 * (used for clicks and the Character -> Pair Detail View transition).
 */
export function triggerWaterWave(x: number, y: number, strong = false) {
  if (typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  if (strong) {
    globalRipples.push(
      {
        x,
        y,
        r: 10,
        maxR: Math.max(window.innerWidth, window.innerHeight) * 0.76,
        alpha: 0.54,
        lineWidth: 2.2,
        speed: 14,
        arcOffset: 0,
      },
      {
        x,
        y,
        r: 3,
        maxR: Math.max(window.innerWidth, window.innerHeight) * 0.58,
        alpha: 0.38,
        lineWidth: 1.35,
        speed: 9.8,
        arcOffset: 1.2,
      },
      {
        x,
        y,
        r: 1,
        maxR: Math.max(window.innerWidth, window.innerHeight) * 0.4,
        alpha: 0.28,
        lineWidth: 0.9,
        speed: 7.2,
        arcOffset: 2.6,
      }
    );
    for (let i = 0; i < 14; i++) {
      const ang = (Math.PI * 2 * i) / 14 + (i % 2) * 0.14;
      const spd = 1.6 + (i % 3) * 0.85;
      globalFlecks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0,
        maxLife: 48 + (i % 4) * 10,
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
        speed: 3.9,
        arcOffset: Math.random() * Math.PI,
      },
      {
        x,
        y,
        r: 2,
        maxR: 112,
        alpha: 0.28,
        lineWidth: 0.9,
        speed: 2.8,
        arcOffset: Math.random() * Math.PI,
      }
    );
  }
}

/**
 * Lightweight full-viewport canvas water-ripple & caustic disturbance pass
 * reacting instantaneously to native pointer movement and clicks with zero lag.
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
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    let lastX = -999;
    let lastY = -999;
    let lastTime = 0;

    const onMove = (e: PointerEvent) => {
      const now = performance.now();
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      const dist = Math.hypot(dx, dy);
      if (dist > 26 && now - lastTime > 48) {
        lastX = e.clientX;
        lastY = e.clientY;
        lastTime = now;
        globalRipples.push({
          x: e.clientX,
          y: e.clientY,
          r: 4,
          maxR: 72 + Math.min(dist * 0.45, 48),
          alpha: 0.25,
          lineWidth: 1.05,
          speed: 1.9,
          arcOffset: Math.atan2(dy, dx),
        });
        if (Math.random() > 0.45) {
          globalFlecks.push({
            x: e.clientX,
            y: e.clientY,
            vx: -dx * 0.015 + (Math.random() - 0.5) * 0.45,
            vy: -0.35 - Math.random() * 0.4,
            life: 0,
            maxLife: 34,
            size: 1 + Math.random() * 1.1,
          });
        }
        if (globalRipples.length > 42) {
          globalRipples.splice(0, globalRipples.length - 42);
        }
        if (globalFlecks.length > 48) {
          globalFlecks.splice(0, globalFlecks.length - 48);
        }
      }
    };

    const onDown = (e: PointerEvent) => {
      triggerWaterWave(e.clientX, e.clientY, false);
    };

    let rafId = 0;
    const render = () => {
      const isLight = toneRef.current === 'light';
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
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

        // Soft diffused outer caustic ring
        ctx.beginPath();
        ctx.arc(rip.x, rip.y, rip.r, 0, Math.PI * 2);
        ctx.strokeStyle = isLight
          ? `rgba(68, 108, 190, ${(a * 0.62).toFixed(3)})`
          : `rgba(92, 164, 255, ${a.toFixed(3)})`;
        ctx.lineWidth = Math.max(0.45, rip.lineWidth * (1 - progress * 0.55));
        ctx.stroke();

        // Delicate specular water-refraction arc segments (upper highlight glint)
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

      // Drifting caustic micro-flecks stirred by pointer disturbance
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
        const rGrad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.size * 3.6);
        if (isLight) {
          rGrad.addColorStop(0, `rgba(255, 255, 255, ${(p * 0.65).toFixed(3)})`);
          rGrad.addColorStop(0.5, `rgba(92, 134, 214, ${(p * 0.24).toFixed(3)})`);
          rGrad.addColorStop(1, 'rgba(92, 134, 214, 0)');
        } else {
          rGrad.addColorStop(0, `rgba(216, 238, 255, ${(p * 0.48).toFixed(3)})`);
          rGrad.addColorStop(0.5, `rgba(92, 164, 255, ${(p * 0.2).toFixed(3)})`);
          rGrad.addColorStop(1, 'rgba(5, 10, 20, 0)');
        }
        ctx.fillStyle = rGrad;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.size * 3.6, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    rafId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      cancelAnimationFrame(rafId);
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
