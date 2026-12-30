import React from 'react';

const PLANET_BG_URL = '/src/assets/images/riso_planet_bg_1798512035470.jpg';

interface SparkleDef {
  left?: string;
  right?: string;
  top?: string;
  bottom?: string;
  size: number;
  points: 4 | 8;
  delay: string;
  duration: string;
}

/* 6 sharp elongated white 4-point and 8-point starbursts positioned in open margins away from text */
const SPARKLES: SparkleDef[] = [
  { right: '6%', top: '16%', size: 68, points: 8, delay: '0s', duration: '7.5s' },
  { right: '14%', top: '11%', size: 28, points: 8, delay: '-2.1s', duration: '6.2s' },
  { left: '5%', top: '26%', size: 42, points: 4, delay: '-3.8s', duration: '8.4s' },
  { right: '4%', top: '44%', size: 32, points: 4, delay: '-1.4s', duration: '9.2s' },
  { right: '11%', bottom: '18%', size: 54, points: 8, delay: '-4.6s', duration: '8.0s' },
  { left: '6%', bottom: '20%', size: 34, points: 8, delay: '-5.5s', duration: '7.0s' },
];

const StarburstSvg: React.FC<{ points: 4 | 8; size: number }> = ({ points, size }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    {/* Long slender primary 4-point cross */}
    <path
      d="M50 2 L53.2 46.8 L98 50 L53.2 53.2 L50 98 L46.8 53.2 L2 50 L46.8 46.8 Z"
      fill="#F5F5EF"
    />
    {/* Secondary diagonal slender cross for 8-point starburst */}
    {points === 8 && (
      <path
        d="M50 18 L52 48 L82 50 L52 52 L50 82 L48 52 L18 50 L48 48 Z"
        fill="#F5F5EF"
        transform="rotate(45 50 50)"
      />
    )}
  </svg>
);

/**
 * 2-color cobalt & lime risograph planet background on space black (#0A0F14)
 * accented with slow-twinkling sharp white 4-point and 8-point starburst sparkles.
 */
export const OceanAtmosphere: React.FC = () => {
  return (
    <div aria-hidden="true" className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-[#0A0F14]">
      <img
        src={PLANET_BG_URL}
        alt=""
        draggable={false}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover object-left"
      />

      {/* Light edge contrast veil only so cobalt/lime riso texture stays bold and vibrant */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(10, 15, 20, 0.34) 0%, rgba(10, 15, 20, 0.08) 28%, rgba(10, 15, 20, 0.14) 68%, rgba(10, 15, 20, 0.56) 100%)',
        }}
      />

      {/* Elongated sharp white starburst sparkles twinkling slowly */}
      {SPARKLES.map((s, idx) => (
        <span
          key={idx}
          className="sparkle-twinkle absolute select-none"
          style={{
            left: s.left,
            right: s.right,
            top: s.top,
            bottom: s.bottom,
            animationDelay: s.delay,
            animationDuration: s.duration,
          }}
        >
          <StarburstSvg points={s.points} size={s.size} />
        </span>
      ))}
    </div>
  );
};
