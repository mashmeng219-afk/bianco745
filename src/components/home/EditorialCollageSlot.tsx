import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Upload } from 'lucide-react';
import { extractAssetIdsFromFileOrEvent } from '../../modules/storage';

interface EditorialCollageSlotProps {
  /** Resolved custom image URL from IndexedDB (null if using default/placeholder). */
  customUrl: string | null;
  /** Optional default photographic/halftone artwork shipped with the collage. */
  defaultSrc?: string;
  alt: string;
  /** Short editorial label shown on hover toolbar & placeholder state. */
  slotLabel: string;
  /** Code stamp shown inside the vintage blue-duotone halftone placeholder card. */
  placeholderCode: string;
  /** 'cover' for polaroid frames, 'contain' for cutout whale/moon PNG objects. */
  objectFit?: 'cover' | 'contain';
  /** Custom crop/filter styling for the rendered <img>. */
  imgClassName?: string;
  imgStyle?: React.CSSProperties;
  /** Class applied to the outer interactive slot container. */
  className?: string;
  /** Called when the user selects/drops/pastes a new file. */
  onUploadFile: (file: File) => Promise<void>;
  /** Called when the user clicks reset (clears custom IndexedDB asset). */
  onReset: () => void;
  /** Shows subtle placeholder mode when true even if defaultSrc is absent. */
  showEmptyPlaceholder?: boolean;
  /** Allows choosing blend mode behavior for cutout objects. */
  blendMultiplyWhenDefault?: boolean;
  /** Optional dark tone styling for controls placed inside the black corner. */
  darkControls?: boolean;
  /** Notifies parent whether the current image has alpha transparency (for outer blend-mode control). */
  onAlphaDetected?: (hasAlpha: boolean) => void;
  /** When true, applies blend-multiply directly on the image inside non-isolated containers. */
  applyBlendOnImage?: boolean;
}

/**
 * Reusable direct-upload collage slot persisted in IndexedDB.
 * Supports click, drag-and-drop, and Ctrl+V paste with zero harsh boxed UI.
 */
export const EditorialCollageSlot: React.FC<EditorialCollageSlotProps> = ({
  customUrl,
  defaultSrc,
  alt,
  slotLabel,
  placeholderCode,
  objectFit = 'cover',
  imgClassName = '',
  imgStyle,
  className = '',
  onUploadFile,
  onReset,
  showEmptyPlaceholder = false,
  blendMultiplyWhenDefault = false,
  darkControls = false,
  onAlphaDetected,
  applyBlendOnImage = false,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hovered, setHovered] = useState(false);
  const [hasAlpha, setHasAlpha] = useState(false);

  const activeSrc = customUrl ?? (showEmptyPlaceholder ? null : defaultSrc ?? null);
  const isCustom = Boolean(customUrl);

  // Detect alpha transparency on uploaded cutout PNGs so transparent PNGs never multiply into backgrounds awkwardly
  useEffect(() => {
    if (!customUrl) {
      setHasAlpha(false);
      onAlphaDetected?.(false);
      return;
    }
    let alive = true;
    const img = new Image();
    img.onload = () => {
      if (!alive) return;
      try {
        const w = 28;
        const h = Math.max(1, Math.round((img.naturalHeight / Math.max(1, img.naturalWidth)) * w));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = Math.min(48, h);
        const ctx = c.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const data = ctx.getImageData(0, 0, c.width, c.height).data;
        let transparent = 0;
        for (let i = 3; i < data.length; i += 4) {
          if (data[i] < 220) transparent += 1;
        }
        const detected = transparent > c.width * c.height * 0.05;
        setHasAlpha(detected);
        onAlphaDetected?.(detected);
      } catch {
        setHasAlpha(false);
        onAlphaDetected?.(false);
      }
    };
    img.onerror = () => {
      if (alive) {
        setHasAlpha(false);
        onAlphaDetected?.(false);
      }
    };
    img.src = customUrl;
    return () => {
      alive = false;
    };
  }, [customUrl, onAlphaDetected]);

  const handleFile = async (file: File) => {
    setErrorMsg(null);
    setUploading(true);
    try {
      await onUploadFile(file);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '이미지 저장에 실패했습니다.');
    } finally {
      setUploading(false);
    }
  };

  const shouldMultiply = applyBlendOnImage && blendMultiplyWhenDefault && (!isCustom || !hasAlpha);

  return (
    <div
      tabIndex={0}
      role="group"
      aria-label={`${slotLabel} 이미지 슬롯`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragging(false);
        const files = extractAssetIdsFromFileOrEvent(e.dataTransfer);
        if (files.length > 0) handleFile(files[0]);
      }}
      onPaste={(e) => {
        const files = extractAssetIdsFromFileOrEvent(e.clipboardData);
        if (files.length > 0) {
          e.preventDefault();
          e.stopPropagation();
          handleFile(files[0]);
        }
      }}
      className={`relative bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A42B8] ${
        dragging ? 'ring-2 ring-[#0A42B8]' : ''
      } ${className}`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
          e.target.value = '';
        }}
      />

      {activeSrc ? (
        <img
          src={activeSrc}
          alt={alt}
          draggable={false}
          referrerPolicy="no-referrer"
          style={imgStyle}
          className={`w-full h-full ${
            objectFit === 'contain' ? 'object-contain' : 'object-cover'
          } ${shouldMultiply ? 'mix-blend-multiply' : ''} select-none transition-transform duration-500 ${imgClassName}`}
        />
      ) : (
        /* Stylish vintage halftone / cobalt-duotone placeholder card (zero primitive SVG drawings) */
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-full h-full editorial-halftone-placeholder flex flex-col items-center justify-center p-4 text-center cursor-pointer"
        >
          <span className="font-inter text-[9px] font-semibold tracking-[0.26em] text-[#F4F6F9]/80 uppercase mb-1.5">
            {placeholderCode}
          </span>
          <span className="font-shippori text-sm font-semibold text-[#F4F6F9] tracking-wide mb-2">
            {slotLabel}
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#F2D15B] text-[#0E1015] font-inter text-[10px] font-semibold tracking-wider uppercase">
            <Upload className="w-3 h-3" />
            UPLOAD
          </span>
        </button>
      )}

      {/* Dragging overlay */}
      {dragging && (
        <div className="pointer-events-none absolute inset-0 bg-[#0A42B8]/82 text-[#F4F6F9] flex flex-col items-center justify-center gap-1.5 z-30">
          <Upload className="w-5 h-5" />
          <span className="font-inter text-[10px] font-semibold tracking-[0.16em] uppercase">
            DROP IMAGE
          </span>
        </div>
      )}

      {/* Uploading indicator */}
      {uploading && (
        <div className="pointer-events-none absolute inset-0 bg-[#0E1015]/75 text-[#F4F6F9] flex items-center justify-center z-30">
          <span className="font-inter text-[10px] font-semibold tracking-[0.18em] uppercase">
            SAVING…
          </span>
        </div>
      )}

      {/* Subtle floating upload / replace / reset controls shown on hover or keyboard focus */}
      <div
        className={`absolute bottom-2 right-2 z-20 flex items-center gap-1 transition-all duration-200 ${
          hovered || errorMsg ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1 pointer-events-none'
        }`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            inputRef.current?.click();
          }}
          title={`${slotLabel} 업로드 · 교체`}
          className={`inline-flex items-center gap-1 px-2 py-1 text-[10px] font-inter font-semibold tracking-[0.06em] cursor-pointer shadow-md transition-colors ${
            darkControls
              ? 'bg-[#F4F6F9] text-[#0E1015] hover:bg-[#F2D15B]'
              : 'bg-[#0E1015]/92 text-[#F4F6F9] hover:bg-[#0A42B8]'
          }`}
        >
          <Upload className="w-2.5 h-2.5" />
          <span>{isCustom ? '교체' : slotLabel}</span>
        </button>

        {isCustom && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onReset();
            }}
            title="기본 이미지로 복원"
            className={`inline-flex items-center justify-center p-1 text-[10px] cursor-pointer shadow-md transition-colors ${
              darkControls
                ? 'bg-[#0A42B8] text-[#F4F6F9] hover:bg-[#F2D15B] hover:text-[#0E1015]'
                : 'bg-[#F4F6F9]/95 text-[#0E1015] hover:bg-[#0A42B8] hover:text-white'
            }`}
          >
            <RotateCcw className="w-2.5 h-2.5" />
          </button>
        )}
      </div>

      {/* Inline error badge */}
      {errorMsg && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setErrorMsg(null);
          }}
          className="absolute top-2 inset-x-2 z-30 bg-[#8F1D1D] text-[#F4F6F9] font-inter text-[10px] px-2 py-1 cursor-pointer shadow"
        >
          {errorMsg}
        </div>
      )}
    </div>
  );
};
