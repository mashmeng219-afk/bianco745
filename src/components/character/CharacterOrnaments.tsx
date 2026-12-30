import React from 'react';

/**
 * Replaceable ornament asset map for the CHARACTERS dossier screen.
 * Set any slot to an imported image path or URL to replace the default
 * fine-line SVG illustration without modifying layout components.
 */
export interface CharacterDecorAssetMap {
  coralLeft: string | null;
  coralRight: string | null;
  kelpLeft: string | null;
  kelpRight: string | null;
  shellStamp: string | null;
  compassRose: string | null;
  archCrest: string | null;
  paperClip: string | null;
  archivalStamp: string | null;
  inkBlot: string | null;
  routeLine: string | null;
  waveDivider: string | null;
}

export const CHARACTER_DECOR_ASSETS: CharacterDecorAssetMap = {
  coralLeft: null,
  coralRight: null,
  kelpLeft: null,
  kelpRight: null,
  shellStamp: null,
  compassRose: null,
  archCrest: null,
  paperClip: null,
  archivalStamp: null,
  inkBlot: null,
  routeLine: null,
  waveDivider: null,
};

interface DecorProps {
  className?: string;
}

/** Sharp 4-point & 8-point editorial starburst cluster (#4680FF & #F5F5F2). */
export const StarburstCluster: React.FC<DecorProps & { color?: string }> = ({
  className = '',
  color = '#4680FF',
}) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 120 120"
    fill="none"
    className={`pointer-events-none select-none ${className}`}
  >
    {/* Large razor 4-point star */}
    <path
      d="M54 6 L59.5 47.5 L102 53 L59.5 58.5 L54 100 L48.5 58.5 L6 53 L48.5 47.5 Z"
      fill={color}
    />
    {/* Secondary slim diagonal 4-point star */}
    <path
      d="M90 14 L92.2 27.8 L106 30 L92.2 32.2 L90 46 L87.8 32.2 L74 30 L87.8 27.8 Z"
      fill="#F5F5F2"
      fillOpacity="0.88"
    />
    {/* Delicate hairline cross ray */}
    <path
      d="M24 78 L24 98 M14 88 L34 88"
      stroke="#F5F5F2"
      strokeOpacity="0.55"
      strokeWidth="0.9"
    />
    <circle cx="94" cy="84" r="2.2" fill={color} fillOpacity="0.85" />
    <circle cx="24" cy="24" r="1.4" fill="#F5F5F2" fillOpacity="0.6" />
  </svg>
);

/** Intricate branching deep-sea coral fine-line engraving. */
export const CoralBranchOrnament: React.FC<
  DecorProps & { flip?: boolean; stroke?: string }
> = ({ className = '', flip = false, stroke = '#4680FF' }) => {
  const custom = flip
    ? CHARACTER_DECOR_ASSETS.coralRight
    : CHARACTER_DECOR_ASSETS.coralLeft;
  if (custom) {
    return (
      <img
        src={custom}
        alt=""
        aria-hidden="true"
        className={`pointer-events-none select-none object-contain ${className}`}
      />
    );
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 180 280"
      fill="none"
      className={`pointer-events-none select-none ${flip ? 'scale-x-[-1]' : ''} ${className}`}
    >
      <g stroke={stroke} strokeLinecap="round" strokeLinejoin="round">
        {/* Primary stem */}
        <path d="M84 274 C82 232, 92 204, 78 164 C66 128, 76 92, 62 56 C56 42, 48 28, 42 18" strokeWidth="1.3" strokeOpacity="0.62" />
        {/* Inner parallel etching line */}
        <path d="M89 274 C88 236, 98 206, 85 168" strokeWidth="0.65" strokeOpacity="0.34" />
        {/* Left high branch */}
        <path d="M72 132 C52 122, 34 114, 24 94 C19 84, 18 70, 12 62" strokeWidth="1.1" strokeOpacity="0.54" />
        <path d="M40 112 C42 96, 38 82, 34 70" strokeWidth="0.85" strokeOpacity="0.45" />
        <path d="M24 94 C14 96, 8 92, 4 86" strokeWidth="0.7" strokeOpacity="0.36" />
        {/* Right high branch */}
        <path d="M76 146 C100 132, 122 118, 134 94 C140 80, 146 66, 158 52" strokeWidth="1.15" strokeOpacity="0.55" />
        <path d="M112 122 C110 100, 118 82, 124 68" strokeWidth="0.85" strokeOpacity="0.44" />
        <path d="M134 94 C148 92, 158 84, 168 78" strokeWidth="0.75" strokeOpacity="0.38" />
        {/* Mid lower forks */}
        <path d="M82 204 C62 192, 42 184, 28 164 C22 156, 20 144, 16 138" strokeWidth="1.05" strokeOpacity="0.48" />
        <path d="M52 188 C50 172, 46 160, 42 152" strokeWidth="0.75" strokeOpacity="0.38" />
        <path d="M86 198 C108 186, 128 178, 148 158 C158 148, 164 134, 170 124" strokeWidth="1" strokeOpacity="0.46" />
        <path d="M122 178 C126 162, 134 150, 138 142" strokeWidth="0.7" strokeOpacity="0.36" />
        {/* Top crown tendrils */}
        <path d="M62 56 C74 44, 82 32, 86 16" strokeWidth="0.9" strokeOpacity="0.5" />
        <path d="M54 38 C46 38, 36 36, 28 30" strokeWidth="0.75" strokeOpacity="0.42" />
        <path d="M68 88 C54 80, 46 68, 44 54" strokeWidth="0.8" strokeOpacity="0.4" />
        <path d="M72 86 C86 78, 96 64, 102 48" strokeWidth="0.85" strokeOpacity="0.44" />
        {/* Fine polyp dots */}
        <circle cx="42" cy="18" r="2" fill={stroke} fillOpacity="0.6" stroke="none" />
        <circle cx="86" cy="16" r="1.6" fill="#F5F5F2" fillOpacity="0.5" stroke="none" />
        <circle cx="158" cy="52" r="1.8" fill={stroke} fillOpacity="0.55" stroke="none" />
        <circle cx="12" cy="62" r="1.5" fill="#F5F5F2" fillOpacity="0.45" stroke="none" />
        <circle cx="170" cy="124" r="1.5" fill={stroke} fillOpacity="0.45" stroke="none" />
        <circle cx="102" cy="48" r="1.4" fill="#F5F5F2" fillOpacity="0.4" stroke="none" />
      </g>
    </svg>
  );
};

/** Flowing deep-sea kelp fronds with delicate center midrib etchings. */
export const SeaweedKelpOrnament: React.FC<
  DecorProps & { flip?: boolean; stroke?: string }
> = ({ className = '', flip = false, stroke = '#4FA89A' }) => {
  const custom = flip
    ? CHARACTER_DECOR_ASSETS.kelpRight
    : CHARACTER_DECOR_ASSETS.kelpLeft;
  if (custom) {
    return (
      <img
        src={custom}
        alt=""
        aria-hidden="true"
        className={`pointer-events-none select-none object-contain ${className}`}
      />
    );
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 110 260"
      fill="none"
      className={`pointer-events-none select-none ${flip ? 'scale-x-[-1]' : ''} ${className}`}
    >
      <path
        d="M52 256 C50 222, 62 194, 48 162 C36 134, 58 104, 46 72 C38 48, 52 26, 46 8"
        stroke={stroke}
        strokeWidth="1.05"
        strokeOpacity="0.52"
      />
      {/* Left leaf blades */}
      <path
        d="M51 218 C32 214, 16 198, 12 184 C26 186, 42 198, 51 218 Z"
        stroke={stroke}
        strokeWidth="0.85"
        strokeOpacity="0.45"
        fill={stroke}
        fillOpacity="0.06"
      />
      <path
        d="M47 158 C26 154, 12 138, 8 122 C24 126, 40 138, 47 158 Z"
        stroke={stroke}
        strokeWidth="0.85"
        strokeOpacity="0.44"
        fill={stroke}
        fillOpacity="0.05"
      />
      <path
        d="M48 92 C28 84, 18 70, 14 54 C28 58, 42 74, 48 92 Z"
        stroke={stroke}
        strokeWidth="0.8"
        strokeOpacity="0.4"
      />
      {/* Right leaf blades */}
      <path
        d="M54 192 C74 184, 88 168, 94 152 C78 156, 62 170, 54 192 Z"
        stroke={stroke}
        strokeWidth="0.85"
        strokeOpacity="0.44"
        fill={stroke}
        fillOpacity="0.05"
      />
      <path
        d="M49 126 C72 120, 88 104, 96 86 C78 90, 60 106, 49 126 Z"
        stroke={stroke}
        strokeWidth="0.8"
        strokeOpacity="0.42"
      />
      <path
        d="M46 62 C64 56, 78 42, 84 26 C68 30, 54 44, 46 62 Z"
        stroke={stroke}
        strokeWidth="0.75"
        strokeOpacity="0.38"
      />
    </svg>
  );
};

/** Fine-line nautilus / spiral shell archival engraving. */
export const ShellEtchingOrnament: React.FC<
  DecorProps & { stroke?: string }
> = ({ className = '', stroke = '#4680FF' }) => {
  if (CHARACTER_DECOR_ASSETS.shellStamp) {
    return (
      <img
        src={CHARACTER_DECOR_ASSETS.shellStamp}
        alt=""
        aria-hidden="true"
        className={`pointer-events-none select-none object-contain ${className}`}
      />
    );
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 110 110"
      fill="none"
      className={`pointer-events-none select-none ${className}`}
    >
      {/* Nautilus spiral silhouette */}
      <path
        d="M58 92 C28 94, 12 72, 16 44 C20 20, 44 10, 66 16 C86 22, 96 42, 90 62 C86 76, 72 86, 56 84 C40 82, 30 68, 34 52 C38 38, 52 30, 64 36 C74 41, 78 52, 72 62 C67 70, 56 72, 50 66 C45 61, 46 52, 52 48 C56 45, 62 47, 63 52"
        stroke={stroke}
        strokeWidth="1.05"
        strokeOpacity="0.62"
      />
      {/* Chamber ribbing */}
      <g stroke={stroke} strokeWidth="0.6" strokeOpacity="0.36">
        <path d="M56 84 Q50 74 46 62" />
        <path d="M38 74 Q42 64 48 56" />
        <path d="M22 52 Q36 52 46 52" />
        <path d="M30 28 Q42 36 50 46" />
        <path d="M54 14 Q56 26 56 36" />
        <path d="M80 26 Q72 34 66 40" />
        <path d="M90 54 Q78 54 70 54" />
        <path d="M78 78 Q70 70 64 64" />
      </g>
    </svg>
  );
};

/** Hairline nautical compass rose with degree ring & rhumb rays. */
export const CompassRoseOrnament: React.FC<
  DecorProps & { stroke?: string; accent?: string }
> = ({ className = '', stroke = '#F5F5F2', accent = '#4680FF' }) => {
  if (CHARACTER_DECOR_ASSETS.compassRose) {
    return (
      <img
        src={CHARACTER_DECOR_ASSETS.compassRose}
        alt=""
        aria-hidden="true"
        className={`pointer-events-none select-none object-contain ${className}`}
      />
    );
  }
  const ticks = Array.from({ length: 36 }, (_, i) => i * 10);
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 220 220"
      fill="none"
      className={`pointer-events-none select-none ${className}`}
    >
      <circle cx="110" cy="110" r="96" stroke={stroke} strokeOpacity="0.16" strokeWidth="0.8" />
      <circle cx="110" cy="110" r="88" stroke={stroke} strokeOpacity="0.12" strokeWidth="0.6" strokeDasharray="3 4" />
      <circle cx="110" cy="110" r="46" stroke={accent} strokeOpacity="0.28" strokeWidth="0.7" />
      <circle cx="110" cy="110" r="4" stroke={accent} strokeOpacity="0.75" strokeWidth="1" />
      {/* Degree ticks */}
      {ticks.map((deg) => {
        const major = deg % 90 === 0;
        const mid = deg % 30 === 0;
        const len = major ? 9 : mid ? 5.5 : 3;
        return (
          <line
            key={deg}
            x1="110"
            y1={14}
            x2="110"
            y2={14 + len}
            stroke={major ? accent : stroke}
            strokeOpacity={major ? 0.68 : 0.25}
            strokeWidth={major ? 1.1 : 0.6}
            transform={`rotate(${deg} 110 110)`}
          />
        );
      })}
      {/* Cardinal razor points */}
      <path d="M110 18 L116 104 L110 110 L104 104 Z" fill={accent} fillOpacity="0.58" />
      <path d="M110 202 L116 116 L110 110 L104 116 Z" fill={stroke} fillOpacity="0.24" />
      <path d="M202 110 L116 104 L110 110 L116 116 Z" fill={stroke} fillOpacity="0.24" />
      <path d="M18 110 L104 104 L110 110 L104 116 Z" fill={stroke} fillOpacity="0.24" />
      {/* Diagonal minor needles */}
      <path
        d="M52 52 L168 168 M168 52 L52 168"
        stroke={stroke}
        strokeOpacity="0.18"
        strokeWidth="0.65"
      />
      <text
        x="110"
        y="10"
        textAnchor="middle"
        fill={accent}
        fillOpacity="0.72"
        fontSize="8"
        fontFamily="monospace"
        letterSpacing="2"
      >
        N
      </text>
    </svg>
  );
};

/** Layered bathymetric wave contour divider. */
export const WaveDividerSvg: React.FC<
  DecorProps & { stroke?: string }
> = ({ className = '', stroke = '#4680FF' }) => {
  if (CHARACTER_DECOR_ASSETS.waveDivider) {
    return (
      <img
        src={CHARACTER_DECOR_ASSETS.waveDivider}
        alt=""
        aria-hidden="true"
        className={`pointer-events-none select-none object-contain ${className}`}
      />
    );
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 600 40"
      fill="none"
      preserveAspectRatio="none"
      className={`pointer-events-none select-none ${className}`}
    >
      <path
        d="M0 16 C60 4, 120 28, 180 16 C240 4, 300 28, 360 16 C420 4, 480 28, 540 16 C570 10, 588 12, 600 16"
        stroke={stroke}
        strokeOpacity="0.55"
        strokeWidth="1"
      />
      <path
        d="M0 24 C60 12, 120 36, 180 24 C240 12, 300 36, 360 24 C420 12, 480 36, 540 24 C570 18, 588 20, 600 24"
        stroke="#F5F5F2"
        strokeOpacity="0.22"
        strokeWidth="0.75"
      />
      <path
        d="M0 32 C60 20, 120 40, 180 30 C240 20, 300 40, 360 30 C420 20, 480 38, 540 30 C570 25, 588 28, 600 31"
        stroke={stroke}
        strokeOpacity="0.28"
        strokeWidth="0.65"
        strokeDasharray="4 4"
      />
    </svg>
  );
};

/** Circular botanical / filigree portrait ring around the face cut. */
export const PortraitRingFrame: React.FC<{
  children: React.ReactNode;
  accent?: string;
  sizeClass?: string;
  className?: string;
}> = ({
  children,
  accent = '#4680FF',
  sizeClass = 'w-24 h-24',
  className = '',
}) => (
  <div className={`relative inline-flex items-center justify-center shrink-0 ${sizeClass} ${className}`}>
    {/* Outer filigree SVG ring */}
    <svg
      aria-hidden="true"
      viewBox="0 0 120 120"
      fill="none"
      className="pointer-events-none select-none absolute -inset-2.5 w-[calc(100%+20px)] h-[calc(100%+20px)] z-10"
    >
      <circle cx="60" cy="60" r="54" stroke={accent} strokeOpacity="0.68" strokeWidth="0.9" />
      <circle cx="60" cy="60" r="50" stroke="#F5F5F2" strokeOpacity="0.28" strokeWidth="0.6" strokeDasharray="2 3" />
      {/* Top 4-point crest */}
      <path d="M60 1 L62 8 L69 10 L62 12 L60 19 L58 12 L51 10 L58 8 Z" fill={accent} />
      {/* Bottom crescent tick */}
      <path d="M52 110 Q60 116 68 110" stroke="#F5F5F2" strokeOpacity="0.6" strokeWidth="0.9" />
      {/* Left/right diamond ticks */}
      <path d="M6 60 L10 57 L14 60 L10 63 Z" fill="#F5F5F2" fillOpacity="0.72" />
      <path d="M106 60 L110 57 L114 60 L110 63 Z" fill="#F5F5F2" fillOpacity="0.72" />
    </svg>
    <div className="relative w-full h-full rounded-full overflow-hidden bg-[#12161E] border border-[#F5F5F2]/24">
      {children}
    </div>
  </div>
);

/**
 * Editorial gothic/artbook arched detail-zoom window.
 * Wraps zoomed crops of the uploaded full-body artwork with double hairline
 * arch borders and a sharp apex starburst.
 */
export const ArchWindowFrame: React.FC<{
  children: React.ReactNode;
  label?: string;
  accent?: string;
  className?: string;
}> = ({ children, label, accent = '#4680FF', className = '' }) => (
  <div className={`relative flex flex-col items-center ${className}`}>
    {/* Apex fine-line crest star */}
    <svg
      aria-hidden="true"
      viewBox="0 0 28 20"
      fill="none"
      className="pointer-events-none select-none w-5 h-3.5 -mb-1.5 z-20"
    >
      <path
        d="M14 0 L15.6 7.4 L23 9 L15.6 10.6 L14 18 L12.4 10.6 L5 9 L12.4 7.4 Z"
        fill={accent}
      />
    </svg>
    <div className="relative w-full h-full p-[3px] char-arch-shape border border-[#F5F5F2]/36 bg-[#0B0B0D]/80 shadow-[0_10px_24px_rgba(0,0,0,0.45)]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-[2px] char-arch-shape border border-[#4680FF]/45 z-10"
      />
      <div className="relative w-full h-full overflow-hidden char-arch-shape bg-[#11151D]">
        {children}
      </div>
    </div>
    {label && (
      <span className="mt-1 font-mono text-[8px] tracking-[0.18em] text-[#B8C2CC]/75 uppercase">
        {label}
      </span>
    )}
  </div>
);

/** Metallic wire paper clip for the bottom archival pair dossier. */
export const PaperClipSvg: React.FC<DecorProps> = ({ className = '' }) => {
  if (CHARACTER_DECOR_ASSETS.paperClip) {
    return (
      <img
        src={CHARACTER_DECOR_ASSETS.paperClip}
        alt=""
        aria-hidden="true"
        className={`pointer-events-none select-none object-contain ${className}`}
      />
    );
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 36 86"
      fill="none"
      className={`pointer-events-none select-none drop-shadow-[0_4px_5px_rgba(11,11,13,0.34)] ${className}`}
    >
      <path
        d="M12 24 L12 64 C12 73 24 73 24 64 L24 18 C24 8 8 8 8 18 L8 60 C8 65 16 65 16 60 L16 28"
        stroke="#4A5568"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M12 24 L12 64 C12 73 24 73 24 64 L24 18 C24 8 8 8 8 18 L8 60 C8 65 16 65 16 60 L16 28"
        stroke="#D4DCE8"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
};

/** Cobalt circular deep-sea expedition archival seal stamp. */
export const ArchivalStampSvg: React.FC<DecorProps & { code?: string }> = ({
  className = '',
  code = 'PAIR',
}) => {
  if (CHARACTER_DECOR_ASSETS.archivalStamp) {
    return (
      <img
        src={CHARACTER_DECOR_ASSETS.archivalStamp}
        alt=""
        aria-hidden="true"
        className={`pointer-events-none select-none object-contain ${className}`}
      />
    );
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 110 110"
      fill="none"
      className={`pointer-events-none select-none ${className}`}
    >
      <circle cx="55" cy="55" r="48" stroke="#1E4AA8" strokeOpacity="0.48" strokeWidth="1.6" />
      <circle cx="55" cy="55" r="42" stroke="#1E4AA8" strokeOpacity="0.34" strokeWidth="0.9" strokeDasharray="3 3" />
      <path d="M18 55 H92" stroke="#1E4AA8" strokeOpacity="0.28" strokeWidth="0.8" />
      <path d="M55 20 L58 34 L55 37 L52 34 Z" fill="#1E4AA8" fillOpacity="0.45" />
      <text
        x="55"
        y="49"
        textAnchor="middle"
        fill="#1E4AA8"
        fillOpacity="0.58"
        fontSize="8"
        fontFamily="monospace"
        letterSpacing="2"
        fontWeight="700"
      >
        BIANC·ARCHIVE
      </text>
      <text
        x="55"
        y="69"
        textAnchor="middle"
        fill="#1E4AA8"
        fillOpacity="0.62"
        fontSize="11"
        fontFamily="monospace"
        letterSpacing="2.4"
        fontWeight="700"
      >
        {code.slice(0, 6).toUpperCase()}
      </text>
    </svg>
  );
};

/**
 * Fine curved dotted nautical route line connecting Character A and Character B
 * miniature face cuts across the bottom pair introduction dossier.
 */
export const RouteLineSvg: React.FC<DecorProps & { side?: 'left' | 'right' }> = ({
  className = '',
  side = 'left',
}) => {
  if (CHARACTER_DECOR_ASSETS.routeLine) {
    return (
      <img
        src={CHARACTER_DECOR_ASSETS.routeLine}
        alt=""
        aria-hidden="true"
        className={`pointer-events-none select-none object-contain ${side === 'right' ? 'scale-x-[-1]' : ''} ${className}`}
      />
    );
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 220 44"
      fill="none"
      preserveAspectRatio="none"
      className={`pointer-events-none select-none ${side === 'right' ? 'scale-x-[-1]' : ''} ${className}`}
    >
      <path
        d="M2 24 C44 6, 86 40, 134 22 C164 11, 192 16, 218 22"
        stroke="#2756B8"
        strokeWidth="1.2"
        strokeDasharray="3.5 4"
        strokeLinecap="round"
        strokeOpacity="0.72"
      />
      <circle cx="6" cy="22" r="2.6" fill="#2756B8" fillOpacity="0.82" />
      {/* Waypoint cross */}
      <path
        d="M112 20 L112 30 M107 25 L117 25"
        stroke="#0B0B0D"
        strokeOpacity="0.48"
        strokeWidth="0.9"
      />
      {/* Directional arrowhead */}
      <path
        d="M209 17 L218 22 L209 27"
        stroke="#2756B8"
        strokeWidth="1.15"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.8"
      />
    </svg>
  );
};

/** Delicate editorial fine-line arch silhouette shown before full-body PNG upload. */
export const FullBodyPlaceholderFrame: React.FC<{
  sideLabel: 'A' | 'B';
  title: string;
  subtitle?: string;
}> = ({ sideLabel, title, subtitle = '투명 PNG 클릭 · 드래그 · Ctrl+V' }) => (
  <div className="relative w-full h-full flex flex-col items-center justify-end pb-8 pt-6 px-4 text-center select-none group cursor-pointer">
    <svg
      aria-hidden="true"
      viewBox="0 0 240 420"
      fill="none"
      className="pointer-events-none w-full max-w-[240px] h-[92%] max-h-[420px]"
    >
      {/* Double delicate hairline gothic/editorial arch */}
      <path
        d="M18 408 L18 140 C18 68, 66 18, 120 18 C174 18, 222 68, 222 140 L222 408"
        stroke="#F5F5F2"
        strokeOpacity="0.28"
        strokeWidth="0.9"
        strokeDasharray="4 4"
      />
      <path
        d="M28 408 L28 144 C28 78, 72 30, 120 30 C168 30, 212 78, 212 144 L212 408"
        stroke="#4680FF"
        strokeOpacity="0.48"
        strokeWidth="0.8"
      />
      {/* Corner filigree L-ticks */}
      <path d="M12 408 H42 M198 408 H228" stroke="#F5F5F2" strokeOpacity="0.45" strokeWidth="1" />
      {/* Apex 4-point crest */}
      <path
        d="M120 4 L123 14 L133 17 L123 20 L120 30 L117 20 L107 17 L117 14 Z"
        fill="#4680FF"
        fillOpacity="0.8"
      />
      {/* Vertical datum centerline */}
      <line
        x1="120"
        y1="56"
        x2="120"
        y2="386"
        stroke="#F5F5F2"
        strokeOpacity="0.12"
        strokeWidth="0.7"
        strokeDasharray="2 5"
      />
      {/* Subtle scale ticks along left side */}
      {[100, 160, 220, 280, 340].map((y) => (
        <line
          key={y}
          x1="28"
          y1={y}
          x2="38"
          y2={y}
          stroke="#4680FF"
          strokeOpacity="0.32"
          strokeWidth="0.75"
        />
      ))}
      <circle cx="120" cy="176" r="24" stroke="#F5F5F2" strokeOpacity="0.14" strokeWidth="0.7" />
    </svg>

    <div className="absolute inset-0 flex flex-col items-center justify-center px-6">
      <span className="font-editorial text-5xl sm:text-6xl font-medium tracking-tight text-[#4680FF]/45 mb-2 group-hover:text-[#4680FF]/80 transition-colors">
        {sideLabel}
      </span>
      <span className="text-[11px] font-medium tracking-[0.08em] text-[#F5F5F2]/88">
        {title}
      </span>
      <span className="mt-1 font-mono text-[9px] tracking-[0.12em] text-[#B8C2CC]/70">
        {subtitle}
      </span>
    </div>
  </div>
);

/** Subtle torn-corner paper notch & ink crosshair accent */
export const CrosshairMark: React.FC<DecorProps & { color?: string }> = ({
  className = '',
  color = '#F5F5F2',
}) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 18 18"
    fill="none"
    className={`pointer-events-none select-none ${className}`}
  >
    <path d="M9 1 V17 M1 9 H17" stroke={color} strokeWidth="0.9" strokeOpacity="0.65" />
    <circle cx="9" cy="9" r="2.2" stroke={color} strokeWidth="0.7" strokeOpacity="0.4" />
  </svg>
);

/** Tiny double-framed serif corner flourish. */
export const CornerFiligree: React.FC<
  DecorProps & { corner?: 'tl' | 'tr' | 'bl' | 'br'; color?: string }
> = ({ className = '', corner = 'tl', color = '#4680FF' }) => {
  const rotateMap = {
    tl: '',
    tr: 'scale-x-[-1]',
    bl: 'scale-y-[-1]',
    br: 'scale-[-1]',
  };
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 42 42"
      fill="none"
      className={`pointer-events-none select-none ${rotateMap[corner]} ${className}`}
    >
      <path d="M1 41 V6 C1 3 3 1 6 1 H41" stroke={color} strokeOpacity="0.62" strokeWidth="1" />
      <path d="M6 34 V9 C6 7 7 6 9 6 H34" stroke="#F5F5F2" strokeOpacity="0.24" strokeWidth="0.65" />
      <circle cx="11" cy="11" r="1.4" fill={color} fillOpacity="0.82" />
    </svg>
  );
};

/** Fine-line deep-sea card back engraving (cobalt #4680FF on obsidian black, no logos/text). */
export const PairCardBackArt: React.FC<{ className?: string; dimmed?: boolean }> = ({
  className = '',
  dimmed = false,
}) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 260 370"
    fill="none"
    className={`pointer-events-none select-none w-full h-full ${className}`}
  >
    <rect x="8" y="8" width="244" height="354" rx="14" stroke="#4680FF" strokeOpacity={dimmed ? 0.35 : 0.72} strokeWidth="1.2" />
    <rect x="16" y="16" width="228" height="338" rx="10" stroke="#4680FF" strokeOpacity={dimmed ? 0.22 : 0.42} strokeWidth="0.7" strokeDasharray="3 4" />

    {/* Outer radiating nautical rhumb lines */}
    <g stroke="#4680FF" strokeOpacity={dimmed ? 0.14 : 0.26} strokeWidth="0.6">
      <line x1="130" y1="24" x2="130" y2="346" />
      <line x1="24" y1="185" x2="236" y2="185" />
      <line x1="32" y1="42" x2="228" y2="328" />
      <line x1="228" y1="42" x2="32" y2="328" />
      <line x1="130" y1="185" x2="54" y2="28" />
      <line x1="130" y1="185" x2="206" y2="28" />
      <line x1="130" y1="185" x2="54" y2="342" />
      <line x1="130" y1="185" x2="206" y2="342" />
    </g>

    {/* Central double oval compass medallion */}
    <ellipse cx="130" cy="185" rx="78" ry="122" fill="#0B1120" fillOpacity={dimmed ? 0.55 : 0.8} stroke="#4680FF" strokeOpacity={dimmed ? 0.38 : 0.78} strokeWidth="1.15" />
    <ellipse cx="130" cy="185" rx="68" ry="110" stroke="#F5F5F2" strokeOpacity={dimmed ? 0.1 : 0.24} strokeWidth="0.65" strokeDasharray="2 4" />
    <circle cx="130" cy="185" r="48" stroke="#4680FF" strokeOpacity={dimmed ? 0.28 : 0.56} strokeWidth="0.9" />
    <circle cx="130" cy="185" r="38" stroke="#4680FF" strokeOpacity={dimmed ? 0.18 : 0.38} strokeWidth="0.6" strokeDasharray="4 4" />

    {/* Center 4-point compass starburst */}
    <path
      d="M130 116 L139 176 L192 185 L139 194 L130 254 L121 194 L68 185 L121 176 Z"
      stroke="#4680FF"
      strokeOpacity={dimmed ? 0.42 : 0.88}
      strokeWidth="0.95"
      fill="#4680FF"
      fillOpacity={dimmed ? 0.1 : 0.22}
    />
    <path
      d="M130 152 L134 181 L160 185 L134 189 L130 218 L126 189 L100 185 L126 181 Z"
      fill="#F5F5F2"
      fillOpacity={dimmed ? 0.18 : 0.65}
    />
    <circle cx="130" cy="185" r="4.5" fill="#0B0E14" stroke="#4680FF" strokeOpacity={dimmed ? 0.4 : 0.9} strokeWidth="1.1" />

    {/* Symmetrical spiral shell accents top & bottom */}
    <path
      d="M130 34 C118 34, 114 48, 124 54 C132 58, 140 50, 136 42 C133 38, 126 40, 127 45"
      stroke="#4680FF"
      strokeOpacity={dimmed ? 0.3 : 0.68}
      strokeWidth="0.9"
    />
    <path
      d="M130 336 C142 336, 146 322, 136 316 C128 312, 120 320, 124 328 C127 332, 134 330, 133 325"
      stroke="#4680FF"
      strokeOpacity={dimmed ? 0.3 : 0.68}
      strokeWidth="0.9"
    />

    {/* Delicate corner wave flourishes */}
    {[
      '',
      'translate(260,0) scale(-1,1)',
      'translate(0,370) scale(1,-1)',
      'translate(260,370) scale(-1,-1)',
    ].map((tx, idx) => (
      <g key={idx} transform={tx} stroke="#4680FF" strokeOpacity={dimmed ? 0.25 : 0.56} strokeWidth="0.85">
        <path d="M24 62 C24 38, 38 24, 62 24" />
        <path d="M24 44 C32 42, 42 32, 44 24" strokeOpacity={dimmed ? 0.16 : 0.38} />
        <circle cx="34" cy="34" r="2" fill="#4680FF" fillOpacity={dimmed ? 0.2 : 0.6} stroke="none" />
      </g>
    ))}
  </svg>
);

/** Refined twin figure silhouette engraving shown on a pair card front when no transparent PNG is available. */
export const TwinSilhouetteSvg: React.FC<{ hasRight?: boolean; className?: string }> = ({
  hasRight = true,
  className = '',
}) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 220 230"
    fill="none"
    className={`pointer-events-none select-none ${className}`}
  >
    {/* Subtle halo ring behind twin silhouettes */}
    <circle cx="110" cy="108" r="82" stroke="#4680FF" strokeOpacity="0.32" strokeWidth="0.8" strokeDasharray="3 4" />
    <circle cx="110" cy="108" r="68" stroke="#F5F5F2" strokeOpacity="0.14" strokeWidth="0.6" />

    {hasRight ? (
      <>
        {/* Silhouette A (left) */}
        <g transform="translate(-26, 2)">
          <circle cx="104" cy="60" r="14" fill="#4680FF" fillOpacity="0.72" />
          <path
            d="M84 82 C92 76, 116 76, 124 82 L134 140 L122 142 L119 112 L116 206 L106 206 L104 156 L101 206 L91 206 L88 112 L84 142 L72 140 Z"
            fill="#4680FF"
            fillOpacity="0.68"
          />
          <circle cx="104" cy="60" r="14" stroke="#F5F5F2" strokeOpacity="0.52" strokeWidth="0.7" />
          <path
            d="M84 82 C92 76, 116 76, 124 82 L134 140 L122 142 L119 112 L116 206 L106 206 L104 156 L101 206 L91 206 L88 112 L84 142 L72 140 Z"
            stroke="#F5F5F2"
            strokeOpacity="0.35"
            strokeWidth="0.7"
          />
        </g>

        {/* Silhouette B (right, slightly overlaid) */}
        <g transform="translate(30, 8)">
          <circle cx="112" cy="60" r="13.5" fill="#DCEBFF" fillOpacity="0.82" />
          <path
            d="M94 82 C102 75, 122 75, 130 82 L144 166 L128 168 L124 128 L120 202 L104 202 L100 128 L96 168 L80 166 Z"
            fill="#DCEBFF"
            fillOpacity="0.78"
          />
          <circle cx="112" cy="60" r="13.5" stroke="#4680FF" strokeOpacity="0.65" strokeWidth="0.7" />
          <path
            d="M94 82 C102 75, 122 75, 130 82 L144 166 L128 168 L124 128 L120 202 L104 202 L100 128 L96 168 L80 166 Z"
            stroke="#4680FF"
            strokeOpacity="0.5"
            strokeWidth="0.7"
          />
        </g>
      </>
    ) : (
      <g transform="translate(6, 4)">
        <circle cx="104" cy="60" r="16" fill="#4680FF" fillOpacity="0.78" />
        <path
          d="M82 84 C91 77, 117 77, 126 84 L138 144 L124 146 L121 114 L118 208 L107 208 L104 158 L101 208 L90 208 L87 114 L84 146 L70 144 Z"
          fill="#4680FF"
          fillOpacity="0.74"
        />
        <circle cx="104" cy="60" r="16" stroke="#F5F5F2" strokeOpacity="0.5" strokeWidth="0.75" />
      </g>
    )}

    {/* Thin bottom wave baseline */}
    <path
      d="M28 212 C62 204, 96 220, 130 212 C158 205, 178 216, 196 211"
      stroke="#4680FF"
      strokeOpacity="0.58"
      strokeWidth="0.9"
    />
  </svg>
);

/** Intricate ornamental coral/shell frame linework for the front face of a 3D pair card. */
export const CardFrontFrameSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 260 370"
    fill="none"
    className={`pointer-events-none select-none w-full h-full ${className}`}
  >
    {/* Crisp outer & inner engraved card borders */}
    <rect x="6" y="6" width="248" height="358" rx="14" stroke="#4680FF" strokeWidth="1.25" strokeOpacity="0.88" />
    <rect x="13" y="13" width="234" height="344" rx="10" stroke="#F5F5F2" strokeWidth="0.65" strokeOpacity="0.32" />

    {/* Top title banner crest border */}
    <path
      d="M22 24 H238 C240 24, 242 26, 242 28 V54 C242 56, 240 58, 238 58 H22 C20 58, 18 56, 18 54 V28 C18 26, 20 24, 22 24 Z"
      stroke="#4680FF"
      strokeWidth="0.95"
      strokeOpacity="0.78"
      fill="#0D1528"
      fillOpacity="0.78"
    />

    {/* Radiating nautical chart rhumb rays inside main art plate */}
    <g stroke="#4680FF" strokeOpacity="0.24" strokeWidth="0.55">
      <line x1="130" y1="184" x2="18" y2="96" />
      <line x1="130" y1="184" x2="242" y2="96" />
      <line x1="130" y1="184" x2="18" y2="274" />
      <line x1="130" y1="184" x2="242" y2="274" />
      <line x1="130" y1="184" x2="130" y2="62" />
      <line x1="130" y1="184" x2="130" y2="306" />
      <line x1="130" y1="184" x2="22" y2="184" />
      <line x1="130" y1="184" x2="238" y2="184" />
    </g>

    {/* Double dashed sea-chart medallion circles */}
    <circle cx="130" cy="184" r="96" stroke="#4680FF" strokeOpacity="0.46" strokeWidth="0.85" strokeDasharray="3 4" />
    <circle cx="130" cy="184" r="88" stroke="#F5F5F2" strokeOpacity="0.18" strokeWidth="0.55" />

    {/* Bottom-left branching coral engraving */}
    <g stroke="#4680FF" strokeOpacity="0.62" strokeWidth="0.85" strokeLinecap="round">
      <path d="M22 308 C22 288, 28 274, 24 256" />
      <path d="M24 282 C16 276, 15 268, 16 260" />
      <path d="M26 272 C34 266, 38 258, 40 248" />
      <path d="M24 294 C34 290, 42 282, 46 274" />
      <circle cx="24" cy="256" r="1.4" fill="#4680FF" stroke="none" />
      <circle cx="40" cy="248" r="1.2" fill="#F5F5F2" fillOpacity="0.65" stroke="none" />
    </g>

    {/* Bottom-right branching coral engraving (mirrored) */}
    <g transform="translate(260,0) scale(-1,1)" stroke="#4680FF" strokeOpacity="0.62" strokeWidth="0.85" strokeLinecap="round">
      <path d="M22 308 C22 288, 28 274, 24 256" />
      <path d="M24 282 C16 276, 15 268, 16 260" />
      <path d="M26 272 C34 266, 38 258, 40 248" />
      <path d="M24 294 C34 290, 42 282, 46 274" />
      <circle cx="24" cy="256" r="1.4" fill="#4680FF" stroke="none" />
      <circle cx="40" cy="248" r="1.2" fill="#F5F5F2" fillOpacity="0.65" stroke="none" />
    </g>

    {/* Top-left & top-right miniature spiral shells */}
    <g stroke="#4680FF" strokeOpacity="0.62" strokeWidth="0.75">
      <path d="M28 74 C22 74, 20 82, 26 86 C32 88, 36 82, 34 78 C32 75, 28 76, 29 79" />
      <path d="M232 74 C238 74, 240 82, 234 86 C228 88, 224 82, 226 78 C228 75, 232 76, 231 79" />
    </g>

    {/* Cardinal diamond points on chart ring */}
    <path d="M130 84 L133 88 L130 92 L127 88 Z" fill="#4680FF" />
    <path d="M130 276 L133 280 L130 284 L127 280 Z" fill="#4680FF" />
    <path d="M30 184 L34 181 L38 184 L34 187 Z" fill="#F5F5F2" fillOpacity="0.6" />
    <path d="M222 184 L226 181 L230 184 L226 187 Z" fill="#F5F5F2" fillOpacity="0.6" />

    {/* Bottom metadata bar frame */}
    <path
      d="M22 310 H238 C240 310, 242 312, 242 314 V344 C242 346, 240 348, 238 348 H22 C20 348, 18 346, 18 344 V314 C18 312, 20 310, 22 310 Z"
      stroke="#4680FF"
      strokeWidth="0.9"
      strokeOpacity="0.72"
      fill="#0D1528"
      fillOpacity="0.82"
    />
  </svg>
);

