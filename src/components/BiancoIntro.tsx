import React, { useEffect, useState } from 'react';

interface BiancoIntroProps {
  onDone: () => void;
}

/**
 * Entry signature loading screen: writes "Bianco" in luminous cobalt-blue ink
 * with a fountain-pen stroke path, settles briefly, then sweeps away via clip-path.
 * Honors `prefers-reduced-motion: reduce` and allows instant click-to-skip.
 */
export const BiancoIntro: React.FC<BiancoIntroProps> = ({ onDone }) => {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      onDone();
      return;
    }
    const exitTimer = window.setTimeout(() => setExiting(true), 2250);
    const doneTimer = window.setTimeout(() => onDone(), 2950);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onDone]);

  const skip = () => {
    if (exiting) return;
    setExiting(true);
    window.setTimeout(onDone, 620);
  };

  return (
    <div
      role="status"
      aria-label="Bianco 아카이브 불러오는 중"
      onClick={skip}
      className={`fixed inset-0 z-[200] flex flex-col items-center justify-center bg-[#030710] cursor-pointer select-none overflow-hidden ${
        exiting ? 'bianco-intro-exit' : ''
      }`}
    >
      {/* Subtle abyssal light shafts & bioluminescent water glow behind the ink signature */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 64% 48% at 50% 42%, rgba(59, 130, 246, 0.22) 0%, rgba(15, 41, 88, 0.14) 38%, rgba(3, 7, 16, 0) 72%), linear-gradient(125deg, rgba(148, 197, 255, 0.08) 0%, transparent 32%, rgba(92, 164, 255, 0.05) 54%, transparent 74%)',
        }}
      />

      <div className="relative flex flex-col items-center px-6">
        <svg
          viewBox="0 0 640 200"
          className="w-[300px] sm:w-[460px] md:w-[560px] h-auto overflow-visible"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="biancoInkGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#1D4ED8" />
              <stop offset="48%" stopColor="#3B82F6" />
              <stop offset="82%" stopColor="#5CA4FF" />
              <stop offset="100%" stopColor="#CBE5FF" />
            </linearGradient>
            <filter id="biancoInkGlow" x="-22%" y="-35%" width="144%" height="170%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.032"
                numOctaves="2"
                seed="4"
                result="bleedNoise"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="bleedNoise"
                scale="3.2"
                result="feathered"
              />
              <feGaussianBlur in="feathered" stdDeviation="5.5" result="inkBleed" />
              <feGaussianBlur in="SourceGraphic" stdDeviation="2.2" result="coreGlow" />
              <feMerge>
                <feMergeNode in="inkBleed" />
                <feMergeNode in="coreGlow" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle caustic refraction baseline drawn quietly beneath the signature */}
          <path
            d="M 102 156 Q 320 151 538 156"
            stroke="rgba(148, 197, 255, 0.3)"
            strokeWidth="1"
            pathLength="1"
            className="bianco-stroke"
            style={{ animationDuration: '1.85s', animationDelay: '0.15s' }}
          />

          {/* Continuous fountain-pen cursive signature stroke spelling "Bianco" */}
          <g filter="url(#biancoInkGlow)">
            {/* B */}
            <path
              d="M 142 134 C 148 102 162 60 170 42 C 172 37 166 56 158 90 C 166 52 198 34 214 48 C 228 60 212 88 176 92 C 216 90 232 108 220 128 C 206 148 158 148 140 132"
              stroke="url(#biancoInkGrad)"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength="1"
              className="bianco-stroke"
              style={{ animationDuration: '0.72s', animationDelay: '0.08s' }}
            />
            {/* i */}
            <path
              d="M 244 128 C 254 114 260 98 263 88 C 258 108 258 128 268 134 C 276 138 286 128 294 116"
              stroke="url(#biancoInkGrad)"
              strokeWidth="3.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength="1"
              className="bianco-stroke"
              style={{ animationDuration: '0.32s', animationDelay: '0.76s' }}
            />
            {/* i dot */}
            <path
              d="M 269 68 L 270 70"
              stroke="#93C5FD"
              strokeWidth="5.2"
              strokeLinecap="round"
              pathLength="1"
              className="bianco-stroke"
              style={{ animationDuration: '0.12s', animationDelay: '1.05s' }}
            />
            {/* a */}
            <path
              d="M 332 94 C 314 82 292 98 292 118 C 292 136 312 140 326 124 C 332 116 336 102 337 94 C 334 114 334 134 344 135 C 352 136 360 124 366 112"
              stroke="url(#biancoInkGrad)"
              strokeWidth="3.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength="1"
              className="bianco-stroke"
              style={{ animationDuration: '0.38s', animationDelay: '1.02s' }}
            />
            {/* n */}
            <path
              d="M 372 92 C 369 108 367 126 366 134 C 372 110 388 86 402 92 C 412 96 406 120 404 132 C 408 136 418 132 428 116"
              stroke="url(#biancoInkGrad)"
              strokeWidth="3.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength="1"
              className="bianco-stroke"
              style={{ animationDuration: '0.36s', animationDelay: '1.34s' }}
            />
            {/* c */}
            <path
              d="M 462 96 C 452 84 430 92 428 114 C 426 134 446 142 466 124"
              stroke="url(#biancoInkGrad)"
              strokeWidth="3.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength="1"
              className="bianco-stroke"
              style={{ animationDuration: '0.28s', animationDelay: '1.64s' }}
            />
            {/* o */}
            <path
              d="M 498 90 C 478 88 466 108 470 124 C 474 140 498 140 508 122 C 516 108 510 90 494 90 C 490 96 502 104 522 98"
              stroke="url(#biancoInkGrad)"
              strokeWidth="3.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength="1"
              className="bianco-stroke"
              style={{ animationDuration: '0.36s', animationDelay: '1.86s' }}
            />
          </g>

          {/* Subtle serif signature echo settling beneath */}
          <text
            x="320"
            y="182"
            textAnchor="middle"
            fill="rgba(147, 197, 253, 0.58)"
            fontSize="11"
            letterSpacing="0.32em"
            className="bianco-fill-sweep font-ui uppercase"
          >
            PERSONAL ARCHIVE
          </text>
        </svg>
      </div>
    </div>
  );
};
