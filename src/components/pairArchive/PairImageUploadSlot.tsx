import React, { useRef, useState } from 'react';
import { Plus, RotateCcw, Upload } from 'lucide-react';
import { fileToOptimizedDataUrl } from '../../pairArchive/storage';
import { useLazyMediaUrl } from '../../hooks/useLazyMediaUrl';
import { MediaVariant } from '../../firebase/mediaStore';

interface PairImageUploadSlotProps {
  src: string | null;
  alt: string;
  onChange: (nextDataUrl: string | null) => void;
  editing: boolean;
  /** 'cover' for avatars/galleries/polaroids, 'contain' for full-body transparent PNG cutouts */
  objectFit?: 'cover' | 'contain';
  rounded?: 'none' | 'sm' | 'full';
  className?: string;
  imgClassName?: string;
  emptyLabel?: string;
  darkSurface?: boolean;
  maxDimension?: number;
  allowClickInReadMode?: boolean;
  fallbackContent?: React.ReactNode;
  mediaVariant?: MediaVariant;
  lazy?: boolean;
}

/**
 * Tactile analog image upload slot with local File -> optimized WebP Data URL conversion
 * (preserving transparency), lazy fsmedia resolution, and skeleton shimmer placeholders.
 */
export const PairImageUploadSlot: React.FC<PairImageUploadSlotProps> = ({
  src,
  alt,
  onChange,
  editing,
  objectFit = 'cover',
  rounded = 'none',
  className = '',
  imgClassName = '',
  emptyLabel,
  darkSurface = true,
  maxDimension = 1600,
  allowClickInReadMode = true,
  fallbackContent,
  mediaVariant = 'full',
  lazy = true,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const { url: resolvedUrl, loading: mediaLoading, ref: slotRef } = useLazyMediaUrl<HTMLDivElement>(
    src,
    { variant: mediaVariant, lazy }
  );

  const canInteract = editing || (allowClickInReadMode && !src);

  const radiusClass =
    rounded === 'full' ? 'rounded-full' : rounded === 'sm' ? 'rounded-[3px]' : 'rounded-none';

  const handleFile = async (file: File) => {
    setErr(null);
    setBusy(true);
    try {
      const dataUrl = await fileToOptimizedDataUrl(file, maxDimension, 0.82);
      onChange(dataUrl);
    } catch (e) {
      setErr(e instanceof Error ? e.message : '업로드 실패');
    } finally {
      setBusy(false);
    }
  };

  const triggerPicker = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canInteract) return;
    inputRef.current?.click();
  };

  return (
    <div
      ref={slotRef}
      role={canInteract ? 'button' : undefined}
      tabIndex={canInteract ? 0 : undefined}
      aria-label={`${alt} ${src ? '이미지 교체' : '이미지 업로드'}`}
      onClick={triggerPicker}
      onPointerDown={(e) => {
        if (canInteract) e.stopPropagation();
      }}
      onKeyDown={(e) => {
        if (canInteract && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          e.stopPropagation();
          inputRef.current?.click();
        }
      }}
      onDragOver={(e) => {
        if (!canInteract) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        if (!canInteract) return;
        e.preventDefault();
        e.stopPropagation();
        setDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file && file.type.startsWith('image/')) handleFile(file);
      }}
      className={`group relative overflow-hidden select-none ${radiusClass} ${
        canInteract ? 'cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9E2A2B]' : ''
      } ${dragging ? 'ring-2 ring-[#9E2A2B] ring-offset-1' : ''} ${className}`}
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

      {resolvedUrl ? (
        <img
          src={resolvedUrl}
          alt={alt}
          draggable={false}
          loading={lazy ? 'lazy' : undefined}
          decoding="async"
          referrerPolicy="no-referrer"
          className={`w-full h-full ${
            objectFit === 'contain' ? 'object-contain' : 'object-cover'
          } ${imgClassName}`}
        />
      ) : src && mediaLoading ? (
        <div
          aria-hidden="true"
          className={`w-full h-full ${
            darkSurface ? 'skeleton-shimmer-dark' : 'skeleton-shimmer-light'
          }`}
        />
      ) : fallbackContent ? (
        fallbackContent
      ) : (
        <div
          className={`w-full h-full flex flex-col items-center justify-center gap-1 text-center p-2 transition-colors ${
            darkSurface
              ? 'bg-[#2C2A28] text-[#EDE7DC]/78 hover:bg-[#3A3734]'
              : 'bg-[#E5DEC9]/75 text-[#3B332A]/75 hover:bg-[#DDD4BC]'
          }`}
        >
          <Plus className="w-5 h-5 stroke-[1.75] opacity-85" />
          {emptyLabel && (
            <span className="font-mono text-[9.5px] tracking-[0.06em] opacity-80 leading-tight">
              {emptyLabel}
            </span>
          )}
        </div>
      )}

      {/* Subtle hover controls when an image exists in edit mode */}
      {src && editing && (
        <div
          className={`absolute inset-x-0 bottom-0 p-1.5 flex items-center justify-center gap-1 bg-gradient-to-t from-black/75 via-black/45 to-transparent opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity ${
            rounded === 'full' ? 'pb-2.5' : ''
          }`}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              inputRef.current?.click();
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#F3EDE3] text-[#241D18] text-[9.5px] font-medium cursor-pointer hover:bg-white transition-colors"
            title="이미지 교체"
          >
            <Upload className="w-2.5 h-2.5" />
            <span>교체</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange(null);
            }}
            className="inline-flex items-center justify-center p-1 bg-[#9E2A2B] text-[#F3EDE3] hover:bg-[#B83234] cursor-pointer transition-colors"
            title="이미지 제거"
            aria-label={`${alt} 제거`}
          >
            <RotateCcw className="w-2.5 h-2.5" />
          </button>
        </div>
      )}

      {busy && (
        <div className="absolute inset-0 bg-black/65 text-[#F3EDE3] flex items-center justify-center font-mono text-[10px] tracking-widest">
          SAVING…
        </div>
      )}

      {err && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setErr(null);
          }}
          className="absolute inset-x-1 top-1 bg-[#8F1D1D] text-white text-[9px] px-1.5 py-0.5 text-center cursor-pointer"
        >
          {err}
        </div>
      )}
    </div>
  );
};
