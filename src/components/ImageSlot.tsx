import React, { useEffect, useRef, useState } from 'react';
import { Crop, ImagePlus, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { ImageCrop, ImageSlotValue } from '../types';
import { extractAssetIdsFromFileOrEvent, storageAdapter } from '../modules/storage';

const DEFAULT_CROP: ImageCrop = { zoom: 1, panX: 0, panY: 0 };

export function useResolvedImageUrl(
  image?: ImageSlotValue,
  options?: { variant?: 'thumb' | 'full' }
): string | null {
  const variant = options?.variant ?? 'full';
  const [url, setUrl] = useState<string | null>(image?.fallbackSrc ?? null);

  useEffect(() => {
    let active = true;
    if (!image) {
      setUrl(null);
      return;
    }
    if (image.assetId) {
      storageAdapter
        .getAssetUrl(image.assetId, { variant })
        .then((resolved) => {
          if (active) setUrl(resolved ?? image.fallbackSrc ?? null);
        })
        .catch(() => {
          if (active) setUrl(image.fallbackSrc ?? null);
        });
    } else {
      setUrl(image.fallbackSrc ?? null);
    }
    return () => {
      active = false;
    };
  }, [image?.assetId, image?.fallbackSrc, variant]);

  return url;
}

export function cropToStyle(
  crop?: ImageCrop,
  defaultPosition: { x: number; y: number } = { x: 50, y: 50 }
): React.CSSProperties {
  const c = crop ?? DEFAULT_CROP;
  const posX = Math.max(0, Math.min(100, defaultPosition.x + c.panX));
  const posY = Math.max(0, Math.min(100, defaultPosition.y + c.panY));
  return {
    objectPosition: `${posX}% ${posY}%`,
    transform: c.zoom !== 1 ? `scale(${c.zoom})` : undefined,
    transformOrigin: `${posX}% ${posY}%`,
  };
}

interface ImageSlotProps {
  value?: ImageSlotValue;
  onChange: (next: ImageSlotValue | undefined) => void;
  alt: string;
  className?: string;
  imgClassName?: string;
  emptyLabel?: string;
  fallbackNode?: React.ReactNode;
  allowEdit?: boolean;
  compactControls?: boolean;
  controlsAlwaysVisible?: boolean;
  objectFit?: 'cover' | 'contain';
  defaultPosition?: { x: number; y: number };
  onImageClick?: (e?: React.MouseEvent<HTMLDivElement>) => void;
  maxDimension?: number;
  mediaVariant?: 'thumb' | 'full';
}

export const ImageSlot: React.FC<ImageSlotProps> = ({
  value,
  onChange,
  alt,
  className = '',
  imgClassName = '',
  emptyLabel = '이미지 업로드 · 드래그 · 붙여넣기',
  fallbackNode,
  allowEdit = true,
  compactControls = false,
  controlsAlwaysVisible = false,
  objectFit = 'cover',
  defaultPosition,
  onImageClick,
  maxDimension = 1600,
  mediaVariant = 'full',
}) => {
  const resolvedUrl = useResolvedImageUrl(value, { variant: mediaVariant });
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [draftCrop, setDraftCrop] = useState<ImageCrop>(value?.crop ?? DEFAULT_CROP);
  const [hovered, setHovered] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  useEffect(() => {
    setDraftCrop(value?.crop ?? DEFAULT_CROP);
  }, [value?.crop?.zoom, value?.crop?.panX, value?.crop?.panY]);

  const handleFile = async (file: File) => {
    setErrorMsg(null);
    setUploading(true);
    try {
      const oldAssetId = value?.assetId;
      const result = await storageAdapter.uploadImage(file, { maxDimension });
      onChange({
        assetId: result.assetId,
        alt,
        crop: DEFAULT_CROP,
      });
      if (oldAssetId && oldAssetId !== result.assetId) {
        storageAdapter.deleteAsset(oldAssetId).catch(() => {});
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '이미지 업로드에 실패했습니다.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (value?.assetId) {
      storageAdapter.deleteAsset(value.assetId).catch(() => {});
    }
    onChange(undefined);
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    if (!allowEdit) return;
    const files = extractAssetIdsFromFileOrEvent(e.clipboardData);
    if (files.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      handleFile(files[0]);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    if (!allowEdit) return;
    const files = extractAssetIdsFromFileOrEvent(e.dataTransfer);
    if (files.length > 0) handleFile(files[0]);
  };

  const openFilePicker = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    inputRef.current?.click();
  };

  const handleSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (onImageClick && resolvedUrl) {
      onImageClick(e);
    } else if (!resolvedUrl && allowEdit) {
      openFilePicker();
    }
  };

  const startFocalDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: draftCrop.panX,
      panY: draftCrop.panY,
    };
  };

  const moveFocalDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    const nextPanX = Math.max(-50, Math.min(50, dragStartRef.current.panX - dx * 0.28));
    const nextPanY = Math.max(-50, Math.min(50, dragStartRef.current.panY - dy * 0.28));
    setDraftCrop((prev) => ({
      ...prev,
      panX: Math.round(nextPanX),
      panY: Math.round(nextPanY),
    }));
  };

  const endFocalDrag = () => {
    dragStartRef.current = null;
  };

  const saveCrop = () => {
    if (!value) return;
    onChange({
      ...value,
      crop: draftCrop,
    });
    setCropOpen(false);
  };

  return (
    <>
      <div
        tabIndex={allowEdit ? 0 : -1}
        onPaste={handlePaste}
        onDragOver={(e) => {
          if (!allowEdit) return;
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onClick={handleSurfaceClick}
        className={`relative overflow-hidden select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cobalt)] ${
          dragging ? 'ring-2 ring-[var(--cobalt)] bg-[var(--cobalt)]/10' : ''
        } ${className}`}
      >
        {resolvedUrl ? (
          <img
            src={resolvedUrl}
            alt={alt}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            style={cropToStyle(value?.crop, defaultPosition)}
            className={`w-full h-full ${
              objectFit === 'contain' ? 'object-contain' : 'object-cover'
            } transition-transform duration-300 ${imgClassName}`}
          />
        ) : fallbackNode ? (
          fallbackNode
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-4 text-center bg-[var(--sheet)] border border-dashed border-[var(--rule-soft)] text-[var(--muted)]">
            <ImagePlus className="w-5 h-5" />
            <span className="text-xs font-medium tracking-wide">{emptyLabel}</span>
            <span className="text-[11px] opacity-80">Ctrl+V 붙여넣기 가능</span>
          </div>
        )}

        {dragging && (
          <div className="absolute inset-0 bg-[var(--cobalt)]/90 text-[#F4F8FF] flex flex-col items-center justify-center gap-2 z-20">
            <Upload className="w-6 h-6" />
            <span className="text-xs font-semibold tracking-wider uppercase">
              여기에 놓아 즉시 업로드
            </span>
          </div>
        )}

        {uploading && (
          <div className="absolute inset-0 bg-[#04070D]/80 text-[#EDF3FF] flex items-center justify-center z-20">
            <span className="text-xs font-semibold tracking-widest uppercase">
              WebP 변환·저장 중…
            </span>
          </div>
        )}

        {allowEdit && (hovered || !resolvedUrl || controlsAlwaysVisible) && (
          <div
            className={`absolute ${
              compactControls ? 'bottom-1.5 right-1.5 gap-1' : 'bottom-2.5 right-2.5 gap-1.5'
            } flex items-center z-10`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={openFilePicker}
              title={resolvedUrl ? '이미지 교체' : '이미지 업로드'}
              className="lbl lbl-sheet hover:bg-[var(--cobalt)] hover:text-[#F4F8FF] hover:border-[var(--cobalt)] transition-colors cursor-pointer"
            >
              <Upload className="w-3 h-3" />
              {!compactControls && <span>{resolvedUrl ? '교체' : '업로드'}</span>}
            </button>
            {resolvedUrl && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCropOpen(true);
                }}
                title="크롭 및 초점 조정"
                className="lbl lbl-sheet hover:bg-[var(--ink)] hover:text-[var(--paper)] transition-colors cursor-pointer"
              >
                <Crop className="w-3 h-3" />
                {!compactControls && <span>조정</span>}
              </button>
            )}
            {resolvedUrl && (
              <button
                type="button"
                onClick={handleDelete}
                title="이미지 삭제"
                className="lbl lbl-sheet hover:bg-[#991B1B] hover:text-[#F4F8FF] hover:border-[#991B1B] transition-colors cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        )}

        {errorMsg && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              setErrorMsg(null);
            }}
            className="absolute inset-x-2 top-2 bg-[#7F1D1D] text-[#F4F8FF] text-[11px] px-2.5 py-1.5 z-20 cursor-pointer"
          >
            {errorMsg}
          </div>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/svg+xml"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
            e.target.value = '';
          }}
        />
      </div>

      {/* Crop / Focal Point Adjustment Modal */}
      {cropOpen && resolvedUrl && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-[#020408]/80 p-4"
          onClick={() => setCropOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-[var(--sheet)] border border-[var(--rule)] p-5 text-[var(--ink)] anim-clip-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--rule-soft)]">
              <div>
                <span className="lbl lbl-muted mb-1">CROP / FOCAL POINT</span>
                <h3 className="font-editorial text-xl font-medium">이미지 위치 및 확대 조정</h3>
              </div>
              <button
                type="button"
                onClick={() => setCropOpen(false)}
                className="p-2 hover:bg-[var(--ink)]/10 transition-colors cursor-pointer"
                aria-label="닫기"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[var(--muted)] mt-3 mb-2">
              미리보기를 드래그해 초점을 이동하고 슬라이더로 확대 배율을 조절하세요.
            </p>

            <div
              className="relative w-full aspect-[4/3] overflow-hidden border border-[var(--rule)] bg-[var(--paper)] cursor-grab active:cursor-grabbing"
              onPointerDown={startFocalDrag}
              onPointerMove={moveFocalDrag}
              onPointerUp={endFocalDrag}
              onPointerCancel={endFocalDrag}
            >
              <img
                src={resolvedUrl}
                alt={alt}
                draggable={false}
                style={cropToStyle(draftCrop, defaultPosition)}
                className={`w-full h-full ${
                  objectFit === 'contain' ? 'object-contain' : 'object-cover'
                } pointer-events-none`}
              />
              <div
                className="pointer-events-none absolute w-4 h-4 border border-[#F4F8FF] shadow-[0_0_0_1px_#060910] rounded-full -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${50 + draftCrop.panX}%`, top: `${50 + draftCrop.panY}%` }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4 text-xs">
              <label className="flex flex-col gap-1">
                <span className="font-medium tabular-nums">확대 {draftCrop.zoom.toFixed(2)}×</span>
                <input
                  type="range"
                  min="1"
                  max="2.6"
                  step="0.05"
                  value={draftCrop.zoom}
                  onChange={(e) =>
                    setDraftCrop((prev) => ({ ...prev, zoom: parseFloat(e.target.value) }))
                  }
                  className="accent-[var(--cobalt)]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-medium tabular-nums">가로 {draftCrop.panX}%</span>
                <input
                  type="range"
                  min="-50"
                  max="50"
                  step="1"
                  value={draftCrop.panX}
                  onChange={(e) =>
                    setDraftCrop((prev) => ({ ...prev, panX: parseInt(e.target.value, 10) }))
                  }
                  className="accent-[var(--cobalt)]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-medium tabular-nums">세로 {draftCrop.panY}%</span>
                <input
                  type="range"
                  min="-50"
                  max="50"
                  step="1"
                  value={draftCrop.panY}
                  onChange={(e) =>
                    setDraftCrop((prev) => ({ ...prev, panY: parseInt(e.target.value, 10) }))
                  }
                  className="accent-[var(--cobalt)]"
                />
              </label>
            </div>

            <div className="flex items-center justify-between pt-4 mt-4 border-t border-[var(--rule-soft)]">
              <button
                type="button"
                onClick={() => setDraftCrop(DEFAULT_CROP)}
                className="lbl hover:bg-[var(--ink)] hover:text-[var(--paper)] transition-colors cursor-pointer py-1.5 px-3"
              >
                <RotateCcw className="w-3 h-3" />
                초기화
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCropOpen(false)}
                  className="lbl lbl-muted hover:text-[var(--ink)] cursor-pointer py-1.5 px-3"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={saveCrop}
                  className="lbl lbl-cobalt cursor-pointer py-1.5 px-4"
                >
                  적용
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
