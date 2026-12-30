import React from 'react';

/**
 * Single swap slot for replacing the temporary "TITLE" text with a transparent PNG later.
 * Example: export const HOME_TITLE_IMAGE_SRC: string | null = '/assets/title.png';
 */
export const HOME_TITLE_IMAGE_SRC: string | null = null;

interface HomeCenterTitleProps {
  /** Called when the user clicks the floating title to open the creased-paper self-intro modal. */
  onOpen: () => void;
  /** Temporary text label shown when no transparent PNG image is set. */
  label?: string;
  /** Optional replacement graphic element (e.g. an inline SVG wordmark). */
  customGraphic?: React.ReactNode;
  /** Optional replacement transparent PNG image URL (overrides HOME_TITLE_IMAGE_SRC). */
  imageSrc?: string;
  imageAlt?: string;
}

/**
 * Centered title buoyed on water:
 * - Independent non-harmonic periods for vertical bob (5.3s), tilt (7.9s), and sway (10.3s)
 * - Shimmering inverted water reflection beneath the title
 * - Expanding concentric surface ripples around the contact plane
 * - Swaps seamlessly to a transparent PNG via HOME_TITLE_IMAGE_SRC or imageSrc prop
 */
export const HomeCenterTitle: React.FC<HomeCenterTitleProps> = ({
  onOpen,
  label = 'TITLE',
  customGraphic,
  imageSrc,
  imageAlt = '메인 타이틀 — 클릭하여 자기소개 펼치기',
}) => {
  const resolvedImageSrc = imageSrc ?? HOME_TITLE_IMAGE_SRC;

  const renderMark = (isReflection = false) => {
    if (customGraphic) {
      return (
        <div className="w-full max-w-[300px] sm:max-w-[360px] lg:max-w-[440px] flex items-center justify-center">
          {customGraphic}
        </div>
      );
    }

    if (resolvedImageSrc) {
      return (
        <img
          src={resolvedImageSrc}
          alt={isReflection ? '' : imageAlt}
          referrerPolicy="no-referrer"
          className="w-[68vw] max-w-[300px] sm:max-w-[360px] lg:w-[32vw] lg:max-w-[460px] max-h-[220px] object-contain pointer-events-none select-none"
        />
      );
    }

    return (
      <span
        className={`block font-editorial font-normal text-[clamp(3.2rem,11vw,6.8rem)] lg:text-[clamp(4.4rem,8vw,7.4rem)] leading-[0.9] tracking-[0.16em] pl-[0.16em] select-none ${
          isReflection
            ? 'text-[#D8ECFF]/70'
            : 'text-[#F3F8FF] drop-shadow-[0_4px_24px_rgba(3,14,34,0.55)] group-hover:text-white transition-colors duration-300'
        }`}
      >
        {label}
      </span>
    );
  };

  return (
    <div className="relative z-20 flex flex-col items-center justify-center select-none">
      {/* Concentric expanding surface ripples floating under the title plane */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[62%] left-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
      >
        <span className="underwater-ripple underwater-ripple-1" />
        <span className="underwater-ripple underwater-ripple-2" />
        <span className="underwater-ripple underwater-ripple-3" />
      </div>

      {/* Multi-period floating title rig: bob (5.3s) × tilt (7.9s) × sway (10.3s) */}
      <div className="underwater-title-bob relative">
        <div className="underwater-title-tilt">
          <div className="underwater-title-sway">
            <button
              type="button"
              onClick={onOpen}
              aria-haspopup="dialog"
              aria-label={`${label} — 열어보기`}
              className="group relative flex flex-col items-center justify-center cursor-pointer px-6 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8DCFF]/60 focus-visible:ring-offset-4 focus-visible:ring-offset-transparent rounded-full"
            >
              {/* Primary title mark */}
              <div className="relative flex items-center justify-center">
                {renderMark(false)}
              </div>

              {/* Subtle contact sheen right along waterline */}
              <span
                aria-hidden="true"
                className="pointer-events-none mt-1 h-px w-[68%] bg-gradient-to-r from-transparent via-[#D2E8FF]/45 to-transparent"
              />

              {/* Inverted shimmering water reflection */}
              <div
                aria-hidden="true"
                className="pointer-events-none underwater-reflection -mt-1 flex items-center justify-center overflow-hidden"
              >
                {renderMark(true)}
              </div>

              {/* Subtle handwritten cue below reflection */}
              <span className="mt-1 font-hand text-[16px] sm:text-[18px] tracking-[0.12em] text-[#DCEBFF]/72 group-hover:text-white transition-colors duration-300 drop-shadow-[0_1px_10px_rgba(3,14,34,0.6)]">
                열어보기
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
