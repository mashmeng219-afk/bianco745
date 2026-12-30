import React from 'react';

/**
 * Tactile analog SVG stationery accents (paperclip, metallic binder clip, masking tape strip)
 * rendered only when no custom PNG override is supplied in pair.objects.
 */
export const RedPaperclip: React.FC<{ className?: string; color?: string }> = ({
  className = 'w-7 h-14',
  color = '#A62828',
}) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 36 82"
    fill="none"
    className={`pointer-events-none select-none drop-shadow-[2px_4px_4px_rgba(0,0,0,0.34)] ${className}`}
  >
    <path
      d="M11 24 V61 C11 69.5 25 69.5 25 61 V16 C25 6.5 9 6.5 9 16 V54 C9 59.5 19 59.5 19 54 V24"
      stroke={color}
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M11 24 V61 C11 69.5 25 69.5 25 61 V16 C25 6.5 9 6.5 9 16 V54 C9 59.5 19 59.5 19 54 V24"
      stroke="rgba(255,255,255,0.28)"
      strokeWidth="0.9"
      strokeLinecap="round"
      strokeDasharray="12 18"
    />
  </svg>
);

export const BrassBinderClip: React.FC<{ className?: string }> = ({
  className = 'w-16 h-12',
}) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 88 64"
    fill="none"
    className={`pointer-events-none select-none drop-shadow-[4px_7px_9px_rgba(0,0,0,0.48)] ${className}`}
  >
    {/* Wire handles */}
    <path
      d="M28 24 C10 18 4 22 4 32 C4 42 10 46 28 40"
      stroke="#C9B08A"
      strokeWidth="3"
      strokeLinecap="round"
    />
    <path
      d="M28 24 C10 18 4 22 4 32 C4 42 10 46 28 40"
      stroke="#6C5234"
      strokeWidth="1"
      strokeLinecap="round"
      strokeDasharray="10 14"
    />
    {/* Metallic clip body */}
    <path
      d="M28 14 L74 10 L74 54 L28 50 Z"
      fill="url(#binderBrassGrad)"
      stroke="#3B2B1B"
      strokeWidth="1.2"
    />
    <path d="M28 14 L38 17 L38 47 L28 50 Z" fill="rgba(0,0,0,0.26)" />
    <rect x="65" y="10.5" width="9" height="43" fill="rgba(255,255,255,0.22)" />
    <circle cx="24" cy="32" r="4.5" fill="#1C140F" stroke="#C9B08A" strokeWidth="2.2" />
    <defs>
      <linearGradient id="binderBrassGrad" x1="28" y1="10" x2="74" y2="54" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#6E5438" />
        <stop offset="32%" stopColor="#D7BE96" />
        <stop offset="56%" stopColor="#5C442C" />
        <stop offset="82%" stopColor="#B89B6E" />
        <stop offset="100%" stopColor="#3B2B1B" />
      </linearGradient>
    </defs>
  </svg>
);

export const WashiTapeStrip: React.FC<{ className?: string; color?: string }> = ({
  className = 'w-20 h-6',
  color = 'rgba(232, 224, 200, 0.72)',
}) => (
  <div
    aria-hidden="true"
    style={{
      backgroundColor: color,
      clipPath:
        'polygon(2% 6%, 20% 0%, 44% 7%, 72% 1%, 98% 6%, 96% 36%, 100% 70%, 97% 97%, 70% 93%, 42% 100%, 16% 94%, 1% 96%, 4% 58%, 0% 24%)',
    }}
    className={`pointer-events-none select-none shadow-[0_2px_5px_rgba(0,0,0,0.2)] ${className}`}
  />
);

export const PostalRoundStamp: React.FC<{
  dateText: string;
  codeText: string;
  color?: string;
  className?: string;
}> = ({ dateText, codeText, color = '#2C241E', className = 'w-24 h-24' }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 120 120"
    fill="none"
    className={`pointer-events-none select-none opacity-60 ${className}`}
  >
    <circle cx="60" cy="60" r="46" stroke={color} strokeWidth="2.1" strokeDasharray="3 1" />
    <circle cx="60" cy="60" r="32" stroke={color} strokeWidth="1.2" />
    <line x1="20" y1="51" x2="100" y2="51" stroke={color} strokeWidth="1" />
    <line x1="20" y1="69" x2="100" y2="69" stroke={color} strokeWidth="1" />
    <text
      x="60"
      y="37"
      textAnchor="middle"
      fill={color}
      fontSize="8.5"
      fontFamily="IBM Plex Mono, monospace"
      letterSpacing="2.2"
    >
      ARCHIVE
    </text>
    <text
      x="60"
      y="63"
      textAnchor="middle"
      fill={color}
      fontSize="9"
      fontWeight="600"
      fontFamily="IBM Plex Mono, monospace"
      letterSpacing="1"
    >
      {dateText.slice(0, 11)}
    </text>
    <text
      x="60"
      y="84"
      textAnchor="middle"
      fill={color}
      fontSize="8"
      fontFamily="IBM Plex Mono, monospace"
      letterSpacing="2"
    >
      {codeText}
    </text>
    {/* Wavy postal cancellation lines */}
    <path
      d="M-6 62 Q10 54 24 62 T54 62"
      stroke={color}
      strokeWidth="1.2"
      opacity="0.55"
      transform="translate(-4, 16) rotate(-14 20 62)"
    />
    <path
      d="M-6 69 Q10 61 24 69 T54 69"
      stroke={color}
      strokeWidth="1.2"
      opacity="0.55"
      transform="translate(-4, 16) rotate(-14 20 62)"
    />
  </svg>
);

export const StringTieSeal: React.FC<{ color?: string; className?: string }> = ({
  color = '#9E2A2B',
  className = 'w-14 h-24',
}) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 60 112"
    fill="none"
    className={`pointer-events-none select-none drop-shadow-[2px_4px_6px_rgba(0,0,0,0.34)] ${className}`}
  >
    <path
      d="M30 22 C42 42 42 66 30 90 C18 66 18 42 30 22 Z"
      stroke="#231D18"
      strokeWidth="1.6"
      opacity="0.72"
    />
    <circle cx="30" cy="22" r="11" fill={color} />
    <circle cx="30" cy="22" r="3" fill="#231D18" />
    <circle cx="30" cy="90" r="11" fill={color} />
    <circle cx="30" cy="90" r="3" fill="#231D18" />
  </svg>
);
