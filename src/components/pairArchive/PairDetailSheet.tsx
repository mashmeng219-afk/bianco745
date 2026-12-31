import React from 'react';
import { Edit3, Eye, FolderClosed, Palette, RotateCcw } from 'lucide-react';
import { PairArchiveItem, PairCharacterSheet } from '../../pairArchive/types';
import { PairInlineEdit } from './PairInlineEdit';
import { PairImageUploadSlot } from './PairImageUploadSlot';
import { useResolvedFsMedia } from '../../hooks/useLazyMediaUrl';
import { PostalRoundStamp, WashiTapeStrip } from './PairAnalogClips';

interface PairDetailSheetProps {
  pair: PairArchiveItem;
  editing: boolean;
  canEdit?: boolean;
  onToggleEditing: () => void;
  onClose: () => void;
  onOpenThemePopover: () => void;
  onUpdatePair: (patch: Partial<PairArchiveItem>) => void;
  onUpdateCharacter: (side: 'A' | 'B', patch: Partial<PairCharacterSheet>) => void;
}

interface ColorChipButtonProps {
  label?: string;
  color: string;
  onChange: (hex: string) => void;
  editing: boolean;
  title: string;
}

const ColorChipPicker: React.FC<ColorChipButtonProps> = ({
  color,
  onChange,
  editing,
  title,
}) =>
  editing ? (
    <label
      title={`${title} (${color.toUpperCase()}) — 클릭하여 색상 변경`}
      className="relative group/chip w-9 h-9 sm:w-10 sm:h-10 rounded-[6px] cursor-pointer block shrink-0 border border-black/18 shadow-[0_2px_6px_rgba(0,0,0,0.16)] transition-transform hover:scale-105 focus-within:ring-2 focus-within:ring-[#9E2A2B]"
      style={{ backgroundColor: color }}
    >
      <input
        type="color"
        value={color}
        aria-label={title}
        onChange={(e) => onChange(e.target.value)}
        className="sr-only"
      />
      <span className="pointer-events-none opacity-0 group-hover/chip:opacity-100 transition-opacity absolute -bottom-5 left-1/2 -translate-x-1/2 px-1 py-0.5 bg-[#1C1815] text-[#F5EFE7] font-ibm-mono text-[8px] whitespace-nowrap z-30 shadow">
        {color.toUpperCase()}
      </span>
    </label>
  ) : (
    <div
      title={`${title} (${color.toUpperCase()})`}
      className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-[6px] block shrink-0 border border-black/18 shadow-[0_2px_6px_rgba(0,0,0,0.16)]"
      style={{ backgroundColor: color }}
    />
  );

interface CharacterHalfProps {
  side: 'A' | 'B';
  char: PairCharacterSheet;
  editing: boolean;
  accentColor: string;
  paperColor: string;
  onUpdate: (patch: Partial<PairCharacterSheet>) => void;
}

const CharacterProfileHalf: React.FC<CharacterHalfProps> = ({
  side,
  char,
  editing,
  accentColor,
  onUpdate,
}) => {
  const isRight = side === 'B';

  const handleGalleryChange = (index: 0 | 1 | 2, url: string | null) => {
    const next: [string | null, string | null, string | null] = [...char.gallery];
    next[index] = url;
    onUpdate({ gallery: next });
  };

  const handleEyeChange = (index: 0 | 1, hex: string) => {
    const next: [string, string] = [...char.eyeColors];
    next[index] = hex;
    onUpdate({ eyeColors: next });
  };

  return (
    <div
      className={`flex flex-col gap-4 sm:gap-5 ${
        isRight ? 'pt-8 lg:pt-0 lg:pl-7 xl:pl-9' : 'pb-8 lg:pb-0 lg:pr-7 xl:pr-9'
      }`}
    >
      {/* ===== TOP: Circular Portrait Icon (overlapping card edge) + Korean / English Name ===== */}
      <div
        className={`relative flex items-end gap-4 sm:gap-5 z-20 ${
          isRight ? 'flex-row-reverse text-right' : 'flex-row text-left'
        }`}
      >
        <div className="relative -mb-9 sm:-mb-11 shrink-0">
          <PairImageUploadSlot
            src={char.avatarImage}
            alt={`${char.koreanName || `캐릭터 ${side}`} 원형 초상화`}
            editing={editing}
            allowClickInReadMode={false}
            rounded="full"
            onChange={(url) => onUpdate({ avatarImage: url })}
            darkSurface
            emptyLabel="ICON"
            className="w-[88px] h-[88px] sm:w-[108px] sm:h-[108px] border-[4px] border-[#F8F5EE] shadow-[0_10px_24px_rgba(0,0,0,0.28)]"
          />
        </div>

        <div className="min-w-0 flex-1 pb-2">
          <PairInlineEdit
            as="p"
            value={char.koreanName}
            onChange={(v) => onUpdate({ koreanName: v })}
            editing={editing}
            placeholder="이름"
            className="font-semibold text-[15px] sm:text-[17px] text-[#3B332B] tracking-tight"
            inputClassName={isRight ? 'text-right' : 'text-left'}
          />
          <PairInlineEdit
            as="h2"
            value={char.englishName}
            onChange={(v) => onUpdate({ englishName: v })}
            editing={editing}
            placeholder="Name"
            className="font-playfair font-bold text-[1.75rem] sm:text-[2.3rem] leading-[1.02] text-[#221D18] tracking-[-0.02em]"
            inputClassName={isRight ? 'text-right' : 'text-left'}
          />
        </div>
      </div>

      {/* ===== MAIN CARD: Mirrored Appearance Text + Standing Full-Body + Specs & Color Chips ===== */}
      <div className="relative bg-white/95 rounded-[6px] pair-paper-shadow px-4 sm:px-6 pt-12 sm:pt-14 pb-5 border border-[#2C241E]/8">
        {/* Subtle masking tape corner */}
        <WashiTapeStrip
          className={`absolute -top-2.5 ${isRight ? 'left-5 rotate-[-4deg]' : 'right-5 rotate-[4deg]'} w-14 h-4`}
          color="rgba(224, 214, 192, 0.72)"
        />

        {/* Middle 2-Column Split (mirrored: Text left / Full-body right on A; Full-body left / Text right on B) */}
        <div
          className={`grid grid-cols-1 sm:grid-cols-[1.08fr_0.92fr] gap-5 items-stretch ${
            isRight ? 'sm:grid-cols-[0.92fr_1.08fr]' : ''
          }`}
        >
          {/* Appearance Descriptions Column */}
          <div
            className={`flex flex-col justify-between gap-4 ${
              isRight ? 'sm:order-2 sm:text-right' : 'sm:order-1 sm:text-left'
            }`}
          >
            <div className="space-y-4">
              <div>
                <h3
                  style={{ color: accentColor }}
                  className="font-semibold text-[12px] tracking-[0.04em] mb-1"
                >
                  평소 외관
                </h3>
                <PairInlineEdit
                  as="p"
                  value={char.normalAppearance}
                  onChange={(v) => onUpdate({ normalAppearance: v })}
                  editing={editing}
                  multiline
                  rows={3}
                  placeholder="여기에 설명을 적어주세요."
                  className="text-[12px] leading-[1.68] text-[#3B332C]/90 whitespace-pre-line"
                  inputClassName={isRight ? 'text-right' : 'text-left'}
                />
              </div>

              <div>
                <h3
                  style={{ color: accentColor }}
                  className="font-semibold text-[12px] tracking-[0.04em] mb-1"
                >
                  외관 특징
                </h3>
                <PairInlineEdit
                  as="p"
                  value={char.appearanceTraits}
                  onChange={(v) => onUpdate({ appearanceTraits: v })}
                  editing={editing}
                  multiline
                  rows={3}
                  placeholder="여기에 설명을 적어주세요."
                  className="text-[12px] leading-[1.68] text-[#3B332C]/90 whitespace-pre-line"
                  inputClassName={isRight ? 'text-right' : 'text-left'}
                />
              </div>
            </div>

            {/* Bottom HAIR + EYES Color Chips Row (aligned neatly underneath appearance text) */}
            <div
              className={`pt-3 border-t border-dashed border-[#3B332B]/18 flex items-end gap-5 ${
                isRight ? 'sm:justify-end' : 'sm:justify-start'
              }`}
            >
              <div className={`flex flex-col gap-1.5 ${isRight ? 'items-end' : 'items-start'}`}>
                <span className="font-ibm-mono text-[10px] font-semibold tracking-[0.14em] text-[#2A231D]">
                  HAIR
                </span>
                <ColorChipPicker
                  color={char.hairColor}
                  onChange={(hex) => onUpdate({ hairColor: hex })}
                  editing={editing}
                  title={`${char.koreanName} 헤어 컬러`}
                />
              </div>

              <div className={`flex flex-col gap-1.5 ${isRight ? 'items-end' : 'items-start'}`}>
                <span className="font-ibm-mono text-[10px] font-semibold tracking-[0.14em] text-[#2A231D]">
                  EYES
                </span>
                <div className="flex items-center gap-2">
                  <ColorChipPicker
                    color={char.eyeColors[0]}
                    onChange={(hex) => handleEyeChange(0, hex)}
                    editing={editing}
                    title={`${char.koreanName} 눈동자 컬러 1`}
                  />
                  <ColorChipPicker
                    color={char.eyeColors[1]}
                    onChange={(hex) => handleEyeChange(1, hex)}
                    editing={editing}
                    title={`${char.koreanName} 눈동자 컬러 2`}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Full-Body / Standing Portrait Column + Height & Moe Keyword beneath */}
          <div
            className={`flex flex-col items-center gap-2.5 ${
              isRight ? 'sm:order-1' : 'sm:order-2'
            }`}
          >
            <PairImageUploadSlot
              src={char.fullBodyImage}
              alt={`${char.koreanName || `캐릭터 ${side}`} 전신 이미지`}
              editing={editing}
              allowClickInReadMode={false}
              objectFit="cover"
              onChange={(url) => onUpdate({ fullBodyImage: url })}
              darkSurface
              emptyLabel="전신 업로드"
              maxDimension={1200}
              className="w-full aspect-[3/4.25] shadow-[0_6px_16px_rgba(0,0,0,0.14)]"
            />

            <div className="w-full text-center space-y-0.5 pt-0.5">
              <div className="inline-flex items-baseline justify-center gap-1 font-ibm-mono text-[12px] text-[#3B332B] tabular-nums">
                <PairInlineEdit
                  value={char.heightCm}
                  onChange={(v) => onUpdate({ heightCm: v })}
                  editing={editing}
                  placeholder="000"
                  className="font-semibold text-[#221C17]"
                  inputClassName="w-12 text-center"
                />
                <span className="text-[11px] opacity-65">cm</span>
              </div>
              <PairInlineEdit
                as="p"
                value={char.moeKeyword}
                onChange={(v) => onUpdate({ moeKeyword: v })}
                editing={editing}
                placeholder="모에화 / 특징"
                className="text-[11px] text-[#5C5044] leading-snug"
                inputClassName="text-center"
              />
            </div>
          </div>
        </div>
      </div>

      {/* ===== 3 SQUARE GALLERY IMAGE UPLOAD SLOTS ===== */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
        {([0, 1, 2] as const).map((idx) => (
          <div key={idx} className="relative bg-white p-1.5 pb-2 pair-object-shadow rotate-[0deg]">
            <PairImageUploadSlot
              src={char.gallery[idx]}
              alt={`${char.koreanName || side} 갤러리 ${idx + 1}`}
              editing={editing}
              allowClickInReadMode={false}
              rounded="sm"
              onChange={(url) => handleGalleryChange(idx, url)}
              darkSurface
              emptyLabel={`0${idx + 1}`}
              className="w-full aspect-square"
            />
          </div>
        ))}
      </div>

      {/* ===== BOTTOM FREE DESCRIPTION / RELATIONSHIP MEMO ===== */}
      <div className="relative bg-[#262321] text-[#F2ECE2] rounded-[4px] pair-object-shadow px-4 py-3.5">
        <span className="block font-ibm-mono text-[8.5px] tracking-[0.2em] text-[#F2ECE2]/50 uppercase mb-1.5">
          {side === 'A' ? 'NOTE & RELATIONSHIP · A' : 'NOTE & RELATIONSHIP · B'}
        </span>
        <PairInlineEdit
          as="p"
          value={char.memo}
          onChange={(v) => onUpdate({ memo: v })}
          editing={editing}
          multiline
          rows={3}
          placeholder="여기에 설명을 적어주세요."
          className="text-[12px] leading-[1.68] text-[#F2ECE2]/90 whitespace-pre-line"
          inputClassName="text-[#F2ECE2] placeholder:text-[#F2ECE2]/45 border-[#F2ECE2]/30"
        />
      </div>
    </div>
  );
};

/**
 * Stage 3: Symmetrical Two-Page Pair Profile Sheet.
 * Exact layout faithful to IMG_4138 wireframe wrapped in analog archival paper & open folder styling.
 */
export const PairDetailSheet: React.FC<PairDetailSheetProps> = ({
  pair,
  editing,
  canEdit = false,
  onToggleEditing,
  onClose,
  onOpenThemePopover,
  onUpdatePair,
  onUpdateCharacter,
}) => {
  const { theme, objects } = pair;
  const openFolderBgUrl = useResolvedFsMedia(objects.openFolderBgImage, 'full');

  return (
    <section
      style={{ backgroundColor: theme.deskBg }}
      className="relative w-full min-h-[calc(100dvh-3.5rem)] px-3 sm:px-6 lg:px-10 pt-6 sm:py-8 pb-[max(2rem,env(safe-area-inset-bottom))] overflow-x-clip transition-colors duration-500"
    >
      {/* Subtle Desk Vignette & Paper Noise */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 pair-desk-vignette z-0" />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-[0.07] mix-blend-overlay z-[1]"
        style={{ filter: 'url(#analog-paper-noise)', backgroundColor: '#8A7E70' }}
      />

      {/* Optional real attached open two-page folder image glowing subtly behind sheet (pure black bg vanishes via mix-blend-lighten!) */}
      {openFolderBgUrl && (
        <img
          src={openFolderBgUrl}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="pointer-events-none select-none hidden xl:block absolute top-14 left-1/2 -translate-x-1/2 w-[92%] max-w-[1320px] h-[calc(100%-5rem)] object-fill opacity-[0.22] mix-blend-lighten z-[2]"
        />
      )}

      {/* ===== Top Sheet Control Bar (Right: '파일 덮기' back to Stage 1) ===== */}
      <div className="relative z-30 max-w-[1180px] mx-auto mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-3 min-w-0">
          <span className="font-ibm-mono text-[11px] tracking-[0.2em] text-[#F3EDE3]/70 uppercase whitespace-nowrap">
            {pair.code}
          </span>
          <PairInlineEdit
            as="h1"
            value={pair.title}
            onChange={(v) => onUpdatePair({ title: v })}
            editing={editing}
            placeholder="페어 타이틀"
            className="font-playfair italic font-semibold text-xl sm:text-2xl text-[#FFF9F0] truncate"
            inputClassName="text-[#FFF9F0]"
          />
          {editing && (
            <label className="hidden sm:inline-flex items-center gap-1.5 font-ibm-mono text-[10px] text-[#F3EDE3]/75 ml-2">
              <span>도장:</span>
              <input
                type="text"
                value={pair.stampText}
                onChange={(e) => onUpdatePair({ stampText: e.target.value })}
                className="w-28 bg-black/25 border border-[#F3EDE3]/30 px-1.5 py-0.5 text-[#F3EDE3] text-[10px] uppercase focus:outline-none focus:border-[#F3EDE3]"
              />
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <>
              <button
                type="button"
                onClick={onOpenThemePopover}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 px-3 py-1.5 text-[11px] font-medium border border-[#F3EDE3]/25 text-[#F3EDE3]/90 hover:border-[#F3EDE3]/70 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Palette className="w-3.5 h-3.5" />
                <span>테마 색상</span>
              </button>

              <button
                type="button"
                onClick={onToggleEditing}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 px-3 py-1.5 text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  editing
                    ? 'bg-[#F3EDE3] border-[#F3EDE3] text-[#1F1814]'
                    : 'border-[#F3EDE3]/25 text-[#F3EDE3]/90 hover:border-[#F3EDE3]/70'
                }`}
              >
                {editing ? <Eye className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                <span>{editing ? '읽기 모드' : '편집 모드'}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onClose}
            style={{ backgroundColor: theme.accentColor, borderColor: theme.accentColor }}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 px-4 py-1.5 text-[11px] font-semibold text-[#F8F3EB] border hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
          >
            <FolderClosed className="w-3.5 h-3.5" />
            <span>파일 덮기</span>
          </button>
        </div>
      </div>

      {/* ===== Two-Page Symmetrical Archival Profile Sheet ===== */}
      <article
        style={{ backgroundColor: theme.paperColor }}
        className="relative z-20 max-w-[1180px] mx-auto rounded-[4px] pair-detail-sheet-shadow px-4 sm:px-8 lg:px-12 py-8 sm:py-10 text-[#26201A] pair-sheet-enter overflow-visible"
      >
        {/* Subtle inner paper noise */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[4px] opacity-[0.045]"
          style={{ filter: 'url(#analog-paper-noise)', backgroundColor: '#756859' }}
        />

        {/* Stamped ink impression confirming file opened */}
        <div className="pointer-events-none hidden md:block absolute top-4 right-8 z-30 -rotate-[11deg] opacity-78">
          <div
            style={{ borderColor: theme.stampColor, color: theme.stampColor }}
            className="px-3 py-1 border-2 font-ibm-mono text-[9.5px] font-semibold tracking-[0.22em] uppercase"
          >
            {pair.stampText || 'OPENED'}
          </div>
        </div>

        {/* Quiet archival sheet header */}
        <div className="relative z-10 flex items-center justify-between gap-4 pb-5 mb-6 border-b border-[#2C241E]/14 text-[10px] font-ibm-mono tracking-[0.16em] text-[#5C4F43] uppercase">
          <div className="flex items-center gap-2.5">
            <span>{pair.code}</span>
            <span aria-hidden="true">·</span>
            <span>{pair.yearLabel}</span>
          </div>
          <div className="flex items-center gap-2.5 tabular-nums">
            <span>FILED {pair.dateLabel}</span>
            {editing && (
              <span className="text-[#9E2A2B] font-semibold">· 편집 중 (자동 저장)</span>
            )}
          </div>
        </div>

        {/* Symmetric Grid separated by the exact vertical dashed line */}
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 items-start">
          {/* Center vertical dashed divider on desktop */}
          <div
            aria-hidden="true"
            className="pointer-events-none hidden lg:block absolute inset-y-0 left-1/2 -translate-x-1/2 border-l-[1.5px] border-dashed border-[#3D332B]/28"
          />
          {/* Horizontal dashed divider on mobile */}
          <div
            aria-hidden="true"
            className="pointer-events-none lg:hidden order-2 my-2 border-t-[1.5px] border-dashed border-[#3D332B]/28"
          />

          <div className="order-1">
            <CharacterProfileHalf
              side="A"
              char={pair.characterA}
              editing={editing}
              accentColor={theme.accentColor}
              paperColor={theme.paperColor}
              onUpdate={(patch) => onUpdateCharacter('A', patch)}
            />
          </div>

          <div className="order-3 lg:order-2">
            <CharacterProfileHalf
              side="B"
              char={pair.characterB}
              editing={editing}
              accentColor={theme.accentColor}
              paperColor={theme.paperColor}
              onUpdate={(patch) => onUpdateCharacter('B', patch)}
            />
          </div>
        </div>

        {/* Subtle bottom sheet colophon with postal stamp & quick return */}
        <div className="relative z-10 mt-8 pt-4 border-t border-dashed border-[#3B332B]/20 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <PostalRoundStamp
              dateText={pair.dateLabel}
              codeText={pair.code}
              color={theme.stampColor}
              className="w-14 h-14 -rotate-[8deg]"
            />
            <div className="text-[10.5px] font-ibm-mono text-[#5B4D41] leading-snug">
              <span className="block tracking-[0.14em] uppercase">{pair.subtitle}</span>
              <span className="block opacity-75">
                {pair.characterA.koreanName} &amp; {pair.characterB.koreanName} · 컬러 칩을 눌러 헤어/눈 색상을 변경하세요.
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 px-3 py-1.5 text-[11px] font-medium border border-[#2C241E]/25 text-[#2C241E] hover:bg-[#2C241E] hover:text-[#F5EFE7] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>목록으로 돌아가기</span>
          </button>
        </div>
      </article>
    </section>
  );
};
