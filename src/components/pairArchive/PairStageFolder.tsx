import React, { useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  FolderOpen,
  ImagePlus,
  Palette,
  Plus,
  Trash2,
} from 'lucide-react';
import { PAIR_THEME_PRESETS, PairArchiveItem, PairObjects } from '../../pairArchive/types';
import { PairInlineEdit } from './PairInlineEdit';
import { PairImageUploadSlot } from './PairImageUploadSlot';
import { useResolvedFsMedia } from '../../hooks/useLazyMediaUrl';
import {
  BrassBinderClip,
  PostalRoundStamp,
  RedPaperclip,
  StringTieSeal,
  WashiTapeStrip,
} from './PairAnalogClips';

interface PairStageFolderProps {
  pairs: PairArchiveItem[];
  activeIndex: number;
  slideDirection: 'next' | 'prev' | null;
  editing: boolean;
  canEdit?: boolean;
  transitionPhase: 'idle' | 'stamping' | 'zooming';
  onChangeIndex: (nextIndex: number, dir: 'next' | 'prev') => void;
  onOpenFolder: () => void;
  onToggleEditing: () => void;
  onAddPair: () => void;
  onDeletePair: (id: string) => void;
  onUpdatePair: (patch: Partial<PairArchiveItem>) => void;
  onUpdateObjects: (patch: Partial<PairObjects>) => void;
  onOpenObjectsDrawer: () => void;
  onOpenThemePopover: () => void;
}

/**
 * Stage 1: Analog Desk & Folder Slider.
 * Layered tactile folder, clipped archival paper, specimen photos, memo note,
 * receipt label, string-tie envelope & overlapping editorial serif headline.
 */
export const PairStageFolder: React.FC<PairStageFolderProps> = ({
  pairs,
  activeIndex,
  slideDirection,
  editing,
  canEdit = false,
  transitionPhase,
  onChangeIndex,
  onOpenFolder,
  onToggleEditing,
  onAddPair,
  onDeletePair,
  onUpdatePair,
  onUpdateObjects,
  onOpenObjectsDrawer,
  onOpenThemePopover,
}) => {
  const pair = pairs[activeIndex] ?? pairs[0];
  const dragStartX = useRef<number | null>(null);
  const draggedDistance = useRef(0);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!pair) return null;

  const { theme, objects } = pair;
  const total = pairs.length;
  const prevIdx = (activeIndex - 1 + total) % total;
  const nextIdx = (activeIndex + 1) % total;

  // Resolve folder collage decorative images as lightweight thumbnails
  const tapeUrl = useResolvedFsMedia(objects.tapeImage, 'thumb');
  const folderBgUrl = useResolvedFsMedia(objects.folderImage, 'thumb');
  const clipUrl = useResolvedFsMedia(objects.clipImage, 'thumb');
  const documentBgUrl = useResolvedFsMedia(objects.documentImage, 'thumb');
  const memoUrl = useResolvedFsMedia(objects.memoImage, 'thumb');
  const receiptUrl = useResolvedFsMedia(objects.receiptImage, 'thumb');

  const handlePointerDown = (e: React.PointerEvent) => {
    if (editing || transitionPhase !== 'idle') return;
    if ((e.target as HTMLElement).closest('button, input, textarea, label')) return;
    dragStartX.current = e.clientX;
    draggedDistance.current = 0;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (dragStartX.current === null) return;
    draggedDistance.current = e.clientX - dragStartX.current;
  };

  const handlePointerUp = () => {
    if (dragStartX.current === null) return;
    const dx = draggedDistance.current;
    dragStartX.current = null;
    if (Math.abs(dx) > 65 && total > 1) {
      if (dx < 0) onChangeIndex(nextIdx, 'next');
      else onChangeIndex(prevIdx, 'prev');
    }
  };

  const handleFolderClick = () => {
    if (editing || transitionPhase !== 'idle') return;
    if (Math.abs(draggedDistance.current) > 12) return;
    onOpenFolder();
  };

  // Detect whether attached white-bg paper asset is used on memoImage so we blend smartly
  const isDefaultKraftMemo =
    objects.memoImage?.includes('e53aa295e57a8ea99bf8467d68d6d528') ||
    objects.memoImage?.includes('861ee0e540e4b91fcaae06ccc703b2f0');
  const isDarkBgDoc = objects.documentImage?.includes('10565c46e5e0f29c48335e2e4718fd55');

  const photoA = objects.polaroidImageA ?? pair.characterA.avatarImage ?? pair.characterA.fullBodyImage;
  const photoB = objects.polaroidImageB ?? pair.characterB.avatarImage ?? pair.characterB.fullBodyImage;

  const slideClass =
    transitionPhase === 'zooming'
      ? 'pair-folder-zoom-exit'
      : transitionPhase === 'stamping'
        ? 'pair-desk-shaking'
        : slideDirection === 'next'
          ? 'pair-slide-next'
          : slideDirection === 'prev'
            ? 'pair-slide-prev'
            : '';

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{ backgroundColor: theme.deskBg }}
      className="relative w-full min-h-[calc(100dvh-3.5rem)] flex flex-col justify-between transition-colors duration-700 overflow-x-clip overflow-y-hidden select-none"
    >
      {/* Tactile Desk Lighting & Subtle SVG Paper Grain Noise Overlay */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 pair-desk-vignette z-0" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.075] mix-blend-overlay z-[1]"
        style={{ filter: 'url(#analog-paper-noise)', backgroundColor: '#8A7E70' }}
      />

      {/* ===== Top Workspace Controls Bar (quiet, tactile, below header) ===== */}
      <div className="relative z-30 w-full max-w-[1380px] mx-auto px-5 sm:px-10 pt-5 flex flex-wrap items-center justify-between gap-3">
        {/* Pair index indicator & subtle quick metadata */}
        <div className="flex items-center gap-3 text-[#F3EDE3]/80 font-ibm-mono text-[11px] tracking-[0.16em] uppercase tabular-nums">
          <span className="text-[#F3EDE3] font-medium">
            {String(activeIndex + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
          </span>
          <span aria-hidden="true" className="opacity-35">·</span>
          <PairInlineEdit
            value={pair.code}
            onChange={(v) => onUpdatePair({ code: v })}
            editing={editing}
            placeholder="PAIR 01"
            className="text-[#F3EDE3]/90"
            inputClassName="w-24 text-[#F3EDE3]"
          />
          <span aria-hidden="true" className="hidden sm:inline opacity-35">·</span>
          <span className="hidden sm:inline text-[#F3EDE3]/60">
            {PAIR_THEME_PRESETS[theme.preset as keyof typeof PAIR_THEME_PRESETS]?.label ?? '커스텀 테마'}
          </span>
        </div>

        {/* Editing & Archive Action Controls (Admin only) */}
        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenThemePopover}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 px-3 py-1.5 text-[11px] font-medium tracking-[0.04em] border border-[#F3EDE3]/24 text-[#F3EDE3]/90 hover:border-[#F3EDE3]/65 hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Palette className="w-3.5 h-3.5" />
              <span>테마 · 색상</span>
            </button>

            <button
              type="button"
              onClick={onOpenObjectsDrawer}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 px-3 py-1.5 text-[11px] font-medium tracking-[0.04em] border border-[#F3EDE3]/24 text-[#F3EDE3]/90 hover:border-[#F3EDE3]/65 hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>오브젝트 PNG</span>
            </button>

            <button
              type="button"
              onClick={onToggleEditing}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 px-3 py-1.5 text-[11px] font-semibold tracking-[0.04em] border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                editing
                  ? 'bg-[#F3EDE3] border-[#F3EDE3] text-[#1D1714]'
                  : 'border-[#F3EDE3]/24 text-[#F3EDE3]/90 hover:border-[#F3EDE3]/65 hover:bg-white/5'
              }`}
            >
              {editing ? <Eye className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
              <span>{editing ? '읽기 모드' : '편집 모드'}</span>
            </button>

            <button
              type="button"
              onClick={onAddPair}
              style={{ backgroundColor: theme.accentColor, borderColor: theme.accentColor }}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.04em] border text-[#F5EFE7] hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>새 페어 추가</span>
            </button>

            {total > 1 && (
              <button
                type="button"
                onClick={() => setConfirmDelete((v) => !v)}
                title="현재 페어 삭제"
                aria-label="현재 페어 삭제"
                className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 p-1.5 border border-[#F3EDE3]/20 text-[#F3EDE3]/65 hover:text-[#FCA5A5] hover:border-[#FCA5A5]/60 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Inline Delete Confirm (Admin only) */}
      {canEdit && confirmDelete && total > 1 && (
        <div className="relative z-40 max-w-md mx-auto mt-2 px-4 py-2 bg-[#3A1416] border border-[#F87171]/50 text-[#FEE2E2] text-xs flex items-center gap-3 shadow-lg">
          <span>‘{pair.title}’ 파일을 삭제할까요?</span>
          <button
            type="button"
            onClick={() => {
              setConfirmDelete(false);
              onDeletePair(pair.id);
            }}
            className="px-2.5 py-0.5 bg-[#B91C1C] text-white font-semibold cursor-pointer"
          >
            삭제
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(false)}
            className="px-2 py-0.5 border border-white/25 cursor-pointer"
          >
            취소
          </button>
        </div>
      )}

      {/* ===== CENTER STAGE: Tactile Folder + Clipped Paper + Memo/Receipt Objects ===== */}
      <div className="relative z-20 flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-14 lg:px-20 flex items-center justify-center py-6 lg:py-8">
        {/* Left Arrow Button */}
        {total > 1 && (
          <button
            type="button"
            onClick={() => onChangeIndex(prevIdx, 'prev')}
            aria-label="이전 페어 보기"
            className="hidden sm:flex absolute left-4 lg:left-8 top-1/2 -translate-y-1/2 z-40 w-11 h-11 rounded-full items-center justify-center border border-[#F3EDE3]/28 bg-black/22 text-[#F3EDE3]/88 hover:bg-[#F3EDE3] hover:text-[#1F1713] transition-all cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {/* Right Arrow Button */}
        {total > 1 && (
          <button
            type="button"
            onClick={() => onChangeIndex(nextIdx, 'next')}
            aria-label="다음 페어 보기"
            className="hidden sm:flex absolute right-4 lg:right-8 top-1/2 -translate-y-1/2 z-40 w-11 h-11 rounded-full items-center justify-center border border-[#F3EDE3]/28 bg-black/22 text-[#F3EDE3]/88 hover:bg-[#F3EDE3] hover:text-[#1F1713] transition-all cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}

        {/* Main Interactive Desk Composition (Click -> Stamp Thump -> Zoom-in Stage 3) */}
        <div
          key={pair.id}
          onClick={handleFolderClick}
          role={editing ? undefined : 'button'}
          tabIndex={editing ? -1 : 0}
          aria-label={`${pair.title} 서류철 열기`}
          onKeyDown={(e) => {
            if (!editing && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              handleFolderClick();
            }
          }}
          className={`group relative w-full max-w-[1040px] min-h-[470px] sm:min-h-[530px] lg:min-h-[550px] flex items-center justify-center ${
            editing ? 'cursor-default' : 'cursor-pointer'
          } focus:outline-none ${slideClass}`}
        >
          {/* Right-side Backing Envelope / Kraft File with String-Tie Fastener */}
          <div
            style={{ backgroundColor: theme.folderColor }}
            className="hidden md:flex absolute right-[2%] lg:right-[1.5%] top-[16%] w-[24%] h-[62%] rounded-[2px] pair-folder-shadow pair-folder-surface-grain flex-col justify-end p-4 rotate-[1.8deg] transition-transform duration-500 group-hover:translate-x-1.5 group-hover:rotate-[2.4deg] z-[4]"
          >
            {/* Subtle envelope flap crease */}
            <div className="absolute inset-x-0 top-0 h-[1px] bg-white/25" />
            <div className="absolute left-0 inset-y-0 w-1.5 bg-black/14" />
            {/* String tie seal on right edge */}
            <div className="absolute right-[18%] top-[34%]">
              {tapeUrl ? (
                <img
                  src={tapeUrl}
                  alt="봉투 실링"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-14 h-auto object-contain drop-shadow"
                />
              ) : (
                <StringTieSeal color={theme.accentColor} />
              )}
            </div>
            <span className="font-ibm-mono text-[8.5px] tracking-[0.22em] text-[#241C16]/60 uppercase">
              {pair.code} · ENVELOPE
            </span>
          </div>

          {/* Left-Indexed Main Manila Archive Folder */}
          <div
            style={{ backgroundColor: theme.folderColor }}
            className="relative w-[96%] sm:w-[88%] md:w-[74%] lg:w-[68%] md:-translate-x-[10%] min-h-[430px] sm:min-h-[485px] lg:min-h-[505px] rounded-[6px] pair-folder-shadow transition-transform duration-500 group-hover:-translate-y-1 z-[8]"
          >
            {/* Custom folderImage override if user uploads their own folder PNG */}
            {folderBgUrl ? (
              <img
                src={folderBgUrl}
                alt="서류철 배경"
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover rounded-[6px] pointer-events-none"
              />
            ) : (
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-[6px] pair-folder-surface-grain pointer-events-none"
              />
            )}

            {/* Top sculpted folder tab */}
            <div
              style={{ backgroundColor: theme.folderColor }}
              className="hidden sm:block absolute -top-5 left-[4%] w-[24%] h-7 rounded-t-[8px] shadow-[0_-4px_12px_rgba(0,0,0,0.22)]"
            />

            {/* Left Spine Index Tab (year/edition vertical label matching reference) */}
            <div
              style={{ backgroundColor: theme.folderTabColor }}
              className="hidden sm:flex absolute -left-[28px] top-[24%] w-[32px] h-[36%] rounded-l-[4px] shadow-[-6px_10px_18px_rgba(0,0,0,0.34)] items-center justify-center z-20"
            >
              <span className="book-spine-text font-ibm-mono text-[10.5px] font-medium tracking-[0.22em] text-[#1D1B17]/90 whitespace-nowrap">
                {pair.yearLabel}
              </span>
            </div>

            {/* Brass Binder Clip clamped cleanly on lower-left folder edge */}
            <div className="hidden sm:block absolute -left-8 bottom-[14%] z-30 transition-transform duration-300 group-hover:-rotate-3">
              {clipUrl ? (
                <img
                  src={clipUrl}
                  alt="클립"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-16 h-auto object-contain drop-shadow-[3px_6px_8px_rgba(0,0,0,0.45)]"
                />
              ) : (
                <BrassBinderClip />
              )}
            </div>

            {/* Left margin printed folder metadata */}
            <div className="hidden md:flex flex-col gap-1 absolute left-5 top-10 w-[18%] text-[#241B14]/88 z-10">
              <span className="font-playfair font-bold text-[15px] leading-tight tracking-tight">
                {pair.code}
              </span>
              <span className="font-ibm-mono text-[8.5px] tracking-[0.14em] uppercase opacity-75 leading-snug">
                CHARACTER
                <br />
                PAIR DOSSIER
              </span>
              <div className="mt-2 w-8 h-px bg-[#241B14]/35" />
              <PairInlineEdit
                value={pair.yearLabel}
                onChange={(v) => onUpdatePair({ yearLabel: v })}
                editing={editing}
                placeholder="2024–2026"
                className="font-ibm-mono text-[9px] tracking-[0.08em] opacity-75 tabular-nums"
              />
            </div>

            {/* ===== Clipped Archival Document Sheet sitting inside the folder ===== */}
            <div
              style={{ backgroundColor: theme.paperColor }}
              className="relative md:absolute md:left-[21%] md:right-[5%] md:top-[6%] md:bottom-[4%] m-3 sm:m-5 md:m-0 rounded-[2px] pair-paper-shadow p-4 sm:p-6 flex flex-col justify-between text-[#26201A] rotate-[-0.4deg] z-[15] overflow-visible"
            >
              {/* Subtle torn-paper background texture when user keeps default dark-bg torn sheet */}
              {documentBgUrl && !isDarkBgDoc && (
                <img
                  src={documentBgUrl}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-85"
                />
              )}

              {/* Faint paper noise overlay */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-[0.04]"
                style={{ filter: 'url(#analog-paper-noise)', backgroundColor: '#6E6354' }}
              />

              {/* Red Paperclip pinned across top-right edge of document */}
              <div className="absolute -top-6 right-8 sm:right-12 z-30">
                <RedPaperclip color={theme.accentColor} />
              </div>

              {/* Two Side-by-Side Taped Specimen Photo Cards (Character A & B) */}
              <div className="relative z-10 grid grid-cols-2 gap-3.5 sm:gap-5 pt-2">
                {/* Fig. 01: Character A */}
                <div className="flex flex-col">
                  <div className="relative aspect-[4/4.6] bg-[#E5DDD0] pair-object-shadow rotate-[-0.8deg]">
                    <WashiTapeStrip
                      className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-12 h-4 z-20 rotate-[-2deg]"
                      color="rgba(229, 220, 198, 0.78)"
                    />
                    <PairImageUploadSlot
                      src={photoA}
                      alt={`${pair.characterA.koreanName} 사진`}
                      editing={editing}
                      onChange={(url) => onUpdateObjects({ polaroidImageA: url })}
                      darkSurface={false}
                      emptyLabel="Fig.01"
                      allowClickInReadMode={false}
                      mediaVariant="thumb"
                      className="w-full h-full"
                    />
                    <span className="pointer-events-none absolute bottom-2 left-2 px-1.5 py-0.5 bg-[#F3EDE3]/92 text-[#2A221B] font-serif text-[9px] tracking-[0.04em] shadow-sm">
                      {pair.characterA.koreanName || '캐릭터 A'}
                    </span>
                  </div>
                  <div className="mt-2 font-playfair text-[10px] leading-tight text-[#3E342B]/85">
                    <span className="block italic">Fig. 01</span>
                    <span className="block text-[9.5px] font-ibm-mono tracking-[0.04em] opacity-75">
                      {pair.characterA.englishName || 'Subject A'}
                    </span>
                  </div>
                </div>

                {/* Fig. 02: Character B */}
                <div className="flex flex-col">
                  <div className="relative aspect-[4/4.6] bg-[#D8D0C4] pair-object-shadow rotate-[1.1deg]">
                    <WashiTapeStrip
                      className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-12 h-4 z-20 rotate-[3deg]"
                      color="rgba(229, 220, 198, 0.78)"
                    />
                    <PairImageUploadSlot
                      src={photoB}
                      alt={`${pair.characterB.koreanName} 사진`}
                      editing={editing}
                      onChange={(url) => onUpdateObjects({ polaroidImageB: url })}
                      darkSurface={false}
                      emptyLabel="Fig.02"
                      allowClickInReadMode={false}
                      mediaVariant="thumb"
                      className="w-full h-full"
                    />
                    <span className="pointer-events-none absolute bottom-2 left-2 px-1.5 py-0.5 bg-[#F3EDE3]/92 text-[#2A221B] font-serif text-[9px] tracking-[0.04em] shadow-sm">
                      {pair.characterB.koreanName || '캐릭터 B'}
                    </span>
                  </div>
                  <div className="mt-2 font-playfair text-[10px] leading-tight text-[#3E342B]/85">
                    <span className="block italic">Fig. 02</span>
                    <span className="block text-[9.5px] font-ibm-mono tracking-[0.04em] opacity-75">
                      {pair.characterB.englishName || 'Subject B'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Lower Archival Caption Ledger inside Document */}
              <div className="relative z-10 mt-5 pt-3 border-t border-[#2E251E]/14 flex items-end justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-2 font-ibm-mono text-[8.5px] tracking-[0.16em] text-[#6B5A49] uppercase">
                    <span>ARCHIVE REF.</span>
                    <span className="tabular-nums">{pair.dateLabel}</span>
                  </div>
                  <PairInlineEdit
                    value={pair.archiveNote}
                    onChange={(v) => onUpdatePair({ archiveNote: v })}
                    editing={editing}
                    multiline
                    rows={2}
                    placeholder="파일에 대한 짧은 소개를 입력하세요."
                    className="text-[11px] leading-[1.55] text-[#352B23]/88 max-w-[340px]"
                  />
                </div>

                {/* Round postal ink stamp tucked at bottom-right of document */}
                <PostalRoundStamp
                  dateText={pair.dateLabel}
                  codeText={pair.code}
                  color={theme.stampColor}
                  className="hidden sm:block w-[74px] h-[74px] shrink-0 -rotate-[12deg] -mb-2"
                />
              </div>
            </div>
          </div>

          {/* ===== Right Overlapping Torn Memo Note (Uses Attached Real Paper Asset via Safe Blend) ===== */}
          <div className="hidden lg:block absolute right-[13%] top-[24%] w-[158px] aspect-[3/4.1] rotate-[1.5deg] z-[22] transition-transform duration-500 group-hover:translate-y-1.5 group-hover:rotate-[3deg]">
            {memoUrl ? (
              isDefaultKraftMemo ? (
                <div className="relative w-full h-full bg-[#EFE8DA] pair-object-shadow overflow-hidden p-1">
                  <img
                    src={memoUrl}
                    alt="겹쳐진 메모지"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover mix-blend-multiply scale-[1.18]"
                  />
                  <div className="pointer-events-none absolute inset-x-4 top-[28%] bottom-[16%] flex flex-col justify-between text-[#3A3127]/78">
                    <span className="font-ibm-mono text-[8px] tracking-[0.18em] uppercase border-b border-dashed border-[#3A3127]/28 pb-1">
                      NOTE · {pair.code}
                    </span>
                    <span className="font-playfair italic text-[11px] leading-snug line-clamp-4">
                      {pair.characterA.koreanName} &amp; {pair.characterB.koreanName}
                    </span>
                    <span className="font-ibm-mono text-[7.5px] tracking-[0.14em] opacity-70">
                      {pair.stampText}
                    </span>
                  </div>
                </div>
              ) : (
                <img
                  src={memoUrl}
                  alt="메모지 오브제"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain drop-shadow-[4px_10px_18px_rgba(0,0,0,0.42)]"
                />
              )
            ) : (
              <div
                style={{ backgroundColor: theme.paperColor }}
                className="w-full h-full pair-object-shadow pair-lined-paper p-3 text-[#2E251D]"
              >
                <span className="font-ibm-mono text-[8px] tracking-[0.18em] opacity-65">MEMO</span>
              </div>
            )}
          </div>

          {/* ===== Right Overlapping Vintage Museum/Archive Receipt Card ===== */}
          <div
            style={{ backgroundColor: '#F4EFE4' }}
            className="hidden md:flex flex-col absolute right-[5.5%] lg:right-[6%] top-[19%] w-[148px] lg:w-[162px] pair-object-shadow p-3.5 text-[#2B231D] rotate-[-1.8deg] z-[25] transition-transform duration-500 group-hover:translate-x-1 group-hover:-rotate-[0.5deg]"
          >
            {receiptUrl ? (
              <img
                src={receiptUrl}
                alt="영수증 오브제"
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full aspect-[3/4.2] object-cover"
              />
            ) : (
              <>
                <div className="text-center border-b border-dashed border-[#2B231D]/30 pb-1.5 mb-2">
                  <span className="block font-playfair font-bold text-[12px] tracking-[0.16em]">
                    RECEIPT
                  </span>
                  <span className="block font-ibm-mono text-[7px] tracking-[0.14em] text-[#5B4D40] mt-0.5 uppercase">
                    CHARACTER ARCHIVE
                  </span>
                </div>
                <div className="space-y-1.5 font-ibm-mono text-[8px] leading-tight tabular-nums">
                  <div className="flex justify-between gap-2">
                    <span className="opacity-70">SUBJECT A</span>
                    <span className="font-medium truncate">{pair.characterA.koreanName}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="opacity-70">SUBJECT B</span>
                    <span className="font-medium truncate">{pair.characterB.koreanName}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="opacity-70">HEIGHT</span>
                    <span>{pair.characterA.heightCm} / {pair.characterB.heightCm}</span>
                  </div>
                </div>
                <div className="mt-2.5 pt-1.5 border-t border-dashed border-[#2B231D]/30 flex items-center justify-between font-ibm-mono text-[7.5px]">
                  <span className="opacity-65">DATE</span>
                  <span className="font-semibold tabular-nums">{pair.dateLabel}</span>
                </div>
              </>
            )}
          </div>

          {/* ===== Subtle Crimson/Accent Label Slip peeking behind bottom serif title ===== */}
          <div
            style={{ backgroundColor: theme.accentColor }}
            className="hidden sm:flex items-center justify-center absolute bottom-[11%] left-[44%] w-[160px] h-[44px] shadow-[0_12px_24px_rgba(0,0,0,0.34)] rotate-[-0.8deg] z-[26] px-3"
          >
            <span className="font-ibm-mono text-[9.5px] tracking-[0.22em] text-[#F5EFE7]/92 uppercase whitespace-nowrap">
              {pair.stampText}
            </span>
          </div>

          {/* ===== Bottom Overlapping Giant Serif Editorial Headline ===== */}
          <div className="pointer-events-auto absolute -bottom-2 sm:bottom-[2%] inset-x-0 flex flex-col items-center text-center z-[32] px-4">
            <div className="flex items-baseline justify-center gap-2 sm:gap-3 flex-wrap">
              <span className="font-playfair font-light text-[clamp(2.2rem,5.4vw,4.6rem)] leading-[0.94] tracking-[-0.025em] text-[#F8F3EB] drop-shadow-[0_4px_18px_rgba(0,0,0,0.68)]">
                ({pair.code.replace(/\s+/g, '')})
              </span>
              <PairInlineEdit
                as="h1"
                value={pair.title}
                onChange={(v) => onUpdatePair({ title: v })}
                editing={editing}
                placeholder="Pair Title"
                className="font-playfair italic font-medium text-[clamp(2.5rem,6.2vw,5.25rem)] leading-[0.94] tracking-[-0.02em] text-[#FFFBF4] drop-shadow-[0_4px_20px_rgba(0,0,0,0.72)]"
                inputClassName="text-center max-w-[460px] text-[#FFFBF4]"
              />
            </div>
            <div className="mt-2 flex items-center gap-2.5 text-[11px] font-ibm-mono tracking-[0.14em] text-[#F3EDE3]/80 drop-shadow-[0_2px_8px_rgba(0,0,0,0.75)]">
              <PairInlineEdit
                value={pair.subtitle}
                onChange={(v) => onUpdatePair({ subtitle: v })}
                editing={editing}
                placeholder="Subheading"
                className="uppercase"
                inputClassName="text-center text-[#F3EDE3]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* ===== Bottom Slider Dots & Direct Open Button ===== */}
      <div className="relative z-30 w-full max-w-[1380px] mx-auto px-4 sm:px-10 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        {/* Mobile arrows + clickable pair index tabs */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 max-w-full">
          <button
            type="button"
            onClick={() => onChangeIndex(prevIdx, 'prev')}
            aria-label="이전 페어"
            className="sm:hidden w-11 h-11 shrink-0 flex items-center justify-center border border-[#F3EDE3]/28 text-[#F3EDE3] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto max-w-[175px] sm:max-w-md py-1">
            {pairs.map((p, idx) => {
              const isAct = idx === activeIndex;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() =>
                    onChangeIndex(idx, idx > activeIndex ? 'next' : 'prev')
                  }
                  className={`flex items-center gap-1.5 min-h-[44px] sm:min-h-0 px-2.5 py-1 font-ibm-mono text-[10px] tracking-[0.12em] uppercase transition-all cursor-pointer whitespace-nowrap shrink-0 border-b-2 ${
                    isAct
                      ? 'border-[#F3EDE3] text-[#F3EDE3] font-semibold'
                      : 'border-transparent text-[#F3EDE3]/50 hover:text-[#F3EDE3]/85'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: p.theme.folderColor }}
                  />
                  <span>{p.code}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onChangeIndex(nextIdx, 'next')}
            aria-label="다음 페어"
            className="sm:hidden w-11 h-11 shrink-0 flex items-center justify-center border border-[#F3EDE3]/28 text-[#F3EDE3] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Plain-language action to trigger Stage 2 Stamp -> Stage 3 Open */}
        <div className="flex items-center gap-3 ml-auto">
          <span className="hidden md:inline font-ibm-mono text-[10px] tracking-[0.12em] text-[#F3EDE3]/55">
            좌우 방향키 / 드래그로 전환 · 서류철 클릭 시 열기
          </span>
          <button
            type="button"
            onClick={onOpenFolder}
            disabled={transitionPhase !== 'idle'}
            style={{ backgroundColor: '#F3EDE3', color: '#1E1713' }}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 px-4 py-2 text-[11px] font-semibold tracking-[0.06em] hover:brightness-95 transition-all cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>파일 열기</span>
          </button>
        </div>
      </div>
    </div>
  );
};
