import React from 'react';
import { useResolvedFsMedia } from '../../hooks/useLazyMediaUrl';

interface PairStampOverlayProps {
  visible: boolean;
  stampText: string;
  stampColor: string;
  stampImage: string | null;
  dateLabel: string;
}

/**
 * Stage 2 Transition: Analog distressed red ink stamp ("CONFIDENTIAL" / "OPENED" / custom PNG)
 * slams onto the dossier with overshoot scale + micro-shake before zooming into Stage 3.
 */
export const PairStampOverlay: React.FC<PairStampOverlayProps> = ({
  visible,
  stampText,
  stampColor,
  stampImage,
  dateLabel,
}) => {
  const resolvedStamp = useResolvedFsMedia(stampImage, 'full');
  if (!visible) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-[80] flex items-center justify-center"
    >
      {/* Subtle dark desk focus flash */}
      <div className="absolute inset-0 bg-black/22 pair-stamp-backdrop" />

      <div className="relative translate-x-[6%] -translate-y-[8%] pair-stamp-impact">
        {resolvedStamp ? (
          <img
            src={resolvedStamp}
            alt={stampText || '도장'}
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-[240px] sm:w-[320px] h-auto object-contain select-none"
          />
        ) : (
          <div
            style={{
              color: stampColor,
              borderColor: stampColor,
            }}
            className="relative px-7 sm:px-10 py-3.5 sm:py-4 border-[4px] bg-transparent pair-stamp-ink-texture"
          >
            {/* Inner fine border for authentic rubber stamp impression */}
            <div
              style={{ borderColor: stampColor }}
              className="pointer-events-none absolute inset-[4px] border-[1.5px] opacity-85"
            />
            <span className="block font-playfair font-bold text-[1.95rem] sm:text-[2.75rem] tracking-[0.22em] leading-none uppercase text-center select-none whitespace-nowrap">
              {stampText || 'CONFIDENTIAL'}
            </span>
            <span
              style={{ borderColor: stampColor }}
              className="mt-2 pt-1.5 border-t border-dashed block font-ibm-mono text-[10px] sm:text-[11px] font-medium tracking-[0.3em] text-center opacity-85 tabular-nums"
            >
              FILE OPENED · {dateLabel}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
