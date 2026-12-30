import React, { useEffect, useState } from 'react';
import { Pencil, Save, X } from 'lucide-react';
import { HomeProfileMeta } from '../types';
import { HOME_SCRAPBOOK_COPY } from '../config/homeProfileConfig';
import { ImageSlot } from './ImageSlot';
import creasedDossierPaper from '../assets/images/creased_dossier_paper_1798547179196.jpg';

interface UnfoldingIntroModalProps {
  open: boolean;
  onClose: () => void;
  homeProfile: HomeProfileMeta;
  onUpdateHomeProfile: (next: HomeProfileMeta) => void;
}

type ModalPhase = 'closed' | 'opening' | 'open' | 'closing';

const OPEN_DURATION_MS = 1220;
const CLOSE_DURATION_MS = 640;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Crumpled-to-flat multi-stage unfolding archival dossier sheet.
 * Preserves existing homeProfile editing, hashtags, and avatar ImageSlot upload.
 */
export const UnfoldingIntroModal: React.FC<UnfoldingIntroModalProps> = ({
  open,
  onClose,
  homeProfile,
  onUpdateHomeProfile,
}) => {
  const [phase, setPhase] = useState<ModalPhase>(open ? 'open' : 'closed');
  const [editing, setEditing] = useState(false);
  const [draftNickname, setDraftNickname] = useState(homeProfile.nickname);
  const [draftBio, setDraftBio] = useState(homeProfile.bio);
  const [draftTags, setDraftTags] = useState(homeProfile.hashtags.join(' '));

  useEffect(() => {
    setDraftNickname(homeProfile.nickname);
    setDraftBio(homeProfile.bio);
    setDraftTags(homeProfile.hashtags.join(' '));
  }, [homeProfile.nickname, homeProfile.bio, homeProfile.hashtags.join('|')]);

  useEffect(() => {
    const reduced = prefersReducedMotion();
    let timer: number | undefined;

    if (open) {
      if (reduced) {
        setPhase('open');
      } else {
        setPhase('opening');
        timer = window.setTimeout(() => {
          setPhase('open');
        }, OPEN_DURATION_MS);
      }
    } else if (phase !== 'closed') {
      setEditing(false);
      if (reduced) {
        setPhase('closed');
      } else {
        setPhase('closing');
        timer = window.setTimeout(() => {
          setPhase('closed');
        }, CLOSE_DURATION_MS);
      }
    }

    return () => {
      if (timer) window.clearTimeout(timer);
    };
  }, [open]);

  // Close on Escape key
  useEffect(() => {
    if (phase === 'closed') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, onClose]);

  if (phase === 'closed') return null;

  const isClosing = phase === 'closing';
  const isOpening = phase === 'opening';

  const handleSave = () => {
    const parsedTags = draftTags
      .split(/[,\n]+|\s+(?=#)/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => (t.startsWith('#') ? t : `#${t}`));

    onUpdateHomeProfile({
      ...homeProfile,
      nickname: draftNickname.trim() || '[닉네임]',
      bio: draftBio,
      hashtags: parsedTags,
    });
    setEditing(false);
  };

  const displayNickname = homeProfile.nickname?.trim() || '[닉네임]';
  const displayBio =
    homeProfile.bio?.trim() ||
    '[자기소개를 여기에 입력하세요. 편집을 눌러 프로필 사진, 닉네임, 소개글, 해시태그를 바꿀 수 있습니다.]';
  const displayTags =
    homeProfile.hashtags.length > 0 ? homeProfile.hashtags : ['#기록', '#심해아카이브'];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="자기소개 기록 문서"
      onClick={onClose}
      className={`fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-6 transition-colors duration-500 ${
        isClosing ? 'bg-[#0B0B0D]/15' : 'bg-[#0B0B0D]/76 backdrop-blur-[2px]'
      }`}
    >
      {/* Multi-stage unfolding / crumpling creased archival paper sheet */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-[780px] max-h-[90vh] overflow-y-auto overflow-x-hidden bg-[#F5F5F2] text-[#0B0B0D] ${
          isOpening
            ? 'abyss-paper-unfold'
            : isClosing
              ? 'abyss-paper-crumple pointer-events-none'
              : 'shadow-[0_28px_80px_rgba(0,0,0,0.68),0_0_0_1px_rgba(11,11,13,0.18)]'
        }`}
      >
        {/* Realistic creased paper texture background */}
        <img
          src={creasedDossierPaper}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none opacity-92"
        />

        {/* Animated diagonal/cross crease shading overlay visible during unfolding/crumpling */}
        {(isOpening || isClosing) && (
          <div
            aria-hidden="true"
            className={`absolute inset-0 z-20 pointer-events-none ${
              isOpening ? 'abyss-fold-facets-open' : 'abyss-fold-facets-close'
            }`}
          />
        )}

        {/* Quiet archival cobalt registration corners */}
        <span
          aria-hidden="true"
          className="absolute top-3 left-3 w-4 h-4 border-t-2 border-l-2 border-[#4680FF] pointer-events-none z-10"
        />
        <span
          aria-hidden="true"
          className="absolute top-3 right-3 w-4 h-4 border-t-2 border-r-2 border-[#4680FF] pointer-events-none z-10"
        />
        <span
          aria-hidden="true"
          className="absolute bottom-3 left-3 w-4 h-4 border-b-2 border-l-2 border-[#0B0B0D]/45 pointer-events-none z-10"
        />
        <span
          aria-hidden="true"
          className="absolute bottom-3 right-3 w-4 h-4 border-b-2 border-r-2 border-[#0B0B0D]/45 pointer-events-none z-10"
        />

        {/* Crisp readable sheet contents */}
        <div
          className={`relative z-10 p-5 sm:p-8 md:p-10 ${
            isOpening
              ? 'abyss-intro-content-in'
              : isClosing
                ? 'abyss-intro-content-out'
                : 'opacity-100'
          }`}
        >
          {/* Header Bar */}
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#0B0B0D]/22">
            <div>
              <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.22em] text-[#4680FF] font-bold uppercase mb-1">
                <span>{HOME_SCRAPBOOK_COPY.idCardTitle}</span>
                <span aria-hidden="true" className="text-[#0B0B0D]/30">/</span>
                <span className="text-[#0B0B0D]/65">{HOME_SCRAPBOOK_COPY.idCardNumber}</span>
              </div>
              <h2 className="font-poster text-2xl sm:text-3xl leading-none text-[#0B0B0D] tracking-tight">
                PERSONNEL DOSSIER
              </h2>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {editing ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftNickname(homeProfile.nickname);
                      setDraftBio(homeProfile.bio);
                      setDraftTags(homeProfile.hashtags.join(' '));
                      setEditing(false);
                    }}
                    className="px-2.5 py-1.5 text-[11px] font-bold text-[#0B0B0D]/65 hover:text-[#0B0B0D] cursor-pointer"
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#4680FF] text-[#F5F5F2] text-[11px] font-bold hover:bg-[#3168E3] cursor-pointer transition-colors"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>저장</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#0B0B0D]/30 text-[11px] font-bold text-[#0B0B0D] hover:border-[#4680FF] hover:text-[#4680FF] cursor-pointer transition-colors"
                >
                  <Pencil className="w-3 h-3" />
                  <span>편집</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label="자기소개 닫기"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#0B0B0D] text-[#F5F5F2] text-[11px] font-bold hover:bg-[#4680FF] cursor-pointer transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">닫기</span>
              </button>
            </div>
          </div>

          {/* Body: Photo ID + Profile Bio + Auxiliary Archival Index */}
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-[172px_1fr] gap-6 items-start">
            {/* Left Column: Avatar Photo Upload Slot + Key Spec Lines */}
            <div className="flex flex-col gap-3">
              <div className="relative aspect-[4/5] w-36 sm:w-full border border-[#0B0B0D]/35 bg-[#EAEAE4] overflow-hidden">
                <ImageSlot
                  value={homeProfile.avatar}
                  alt={`${displayNickname} 프로필 이미지`}
                  emptyLabel="사진 올리기"
                  maxDimension={1200}
                  onChange={(nextAvatar) =>
                    onUpdateHomeProfile({ ...homeProfile, avatar: nextAvatar })
                  }
                  className="w-full h-full bg-[#ECECE6]"
                  compactControls
                  fallbackNode={
                    <div className="w-full h-full flex flex-col items-center justify-center text-[#0B0B0D]/55 font-mono text-[10px] tracking-widest gap-1">
                      <span className="text-[#4680FF] text-sm font-bold">+</span>
                      <span>PHOTO</span>
                    </div>
                  }
                />
              </div>

              <dl className="space-y-1.5 pt-1 text-[11px] font-mono border-t border-dotted border-[#0B0B0D]/30">
                <div className="flex justify-between gap-2">
                  <dt className="text-[#0B0B0D]/50">DATE</dt>
                  <dd className="text-[#0B0B0D] font-bold truncate">{HOME_SCRAPBOOK_COPY.birth}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#0B0B0D]/50">BASE</dt>
                  <dd className="text-[#0B0B0D] font-bold truncate">{HOME_SCRAPBOOK_COPY.region}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#0B0B0D]/50">TYPE</dt>
                  <dd className="text-[#4680FF] font-bold truncate">{HOME_SCRAPBOOK_COPY.mbti}</dd>
                </div>
              </dl>
            </div>

            {/* Right Column: Editable Nickname / Bio / Hashtags + Quiet Dossier Lists */}
            <div className="flex flex-col gap-4 min-w-0">
              {editing ? (
                <div className="space-y-3 bg-[#F5F5F2]/80 border border-[#4680FF]/45 p-3.5">
                  <label className="block">
                    <span className="block font-mono text-[10px] tracking-[0.18em] text-[#4680FF] font-bold mb-1">
                      NICKNAME
                    </span>
                    <input
                      type="text"
                      value={draftNickname}
                      onChange={(e) => setDraftNickname(e.target.value)}
                      placeholder="[닉네임]"
                      className="home-retro-input w-full bg-white/95 border-b-2 border-[#0B0B0D]/30 focus:border-[#4680FF] px-2 py-1.5 text-base font-bold text-[#0B0B0D] focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="block font-mono text-[10px] tracking-[0.18em] text-[#4680FF] font-bold mb-1">
                      BIO
                    </span>
                    <textarea
                      rows={4}
                      value={draftBio}
                      onChange={(e) => setDraftBio(e.target.value)}
                      placeholder="[자기소개]"
                      className="home-retro-input w-full bg-white/95 border-b-2 border-[#0B0B0D]/30 focus:border-[#4680FF] px-2 py-1.5 text-sm leading-relaxed text-[#0B0B0D] focus:outline-none resize-y"
                    />
                  </label>
                  <label className="block">
                    <span className="block font-mono text-[10px] tracking-[0.18em] text-[#4680FF] font-bold mb-1">
                      HASHTAGS
                    </span>
                    <input
                      type="text"
                      value={draftTags}
                      onChange={(e) => setDraftTags(e.target.value)}
                      placeholder="#기록 #심해아카이브 #메모"
                      className="home-retro-input w-full bg-white/95 border-b-2 border-[#0B0B0D]/30 focus:border-[#4680FF] px-2 py-1.5 text-xs font-mono text-[#4680FF] focus:outline-none"
                    />
                  </label>
                </div>
              ) : (
                <>
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.2em] text-[#0B0B0D]/55 uppercase mb-0.5">
                      {HOME_SCRAPBOOK_COPY.greetingLine}
                    </p>
                    <h3 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#0B0B0D] leading-tight break-words">
                      {displayNickname}
                    </h3>
                  </div>

                  <p className="text-[14px] sm:text-[15px] leading-[1.82] text-[#0B0B0D]/90 whitespace-pre-wrap break-words bg-[#F5F5F2]/55 px-3 py-2.5 border-l-2 border-[#4680FF]">
                    {displayBio}
                  </p>

                  {/* Hashtags */}
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {displayTags.map((tag, idx) => (
                      <span
                        key={`${tag}-${idx}`}
                        className="font-mono text-[11px] font-bold text-[#4680FF] px-2 py-0.5 border border-[#4680FF]/45 bg-[#F5F5F2]/75"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </>
              )}

              {/* Auxiliary Archival Notes (from HOME_SCRAPBOOK_COPY) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-dotted border-[#0B0B0D]/28 text-xs">
                <div>
                  <h4 className="font-mono text-[10px] tracking-[0.2em] text-[#0B0B0D]/55 font-bold mb-1.5">
                    {HOME_SCRAPBOOK_COPY.skillsTitle}
                  </h4>
                  <ul className="space-y-1 text-[#0B0B0D]/85">
                    {HOME_SCRAPBOOK_COPY.skills.map((item) => (
                      <li key={item} className="flex items-center gap-1.5">
                        <span className="text-[#4680FF] font-bold">✦</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-mono text-[10px] tracking-[0.2em] text-[#0B0B0D]/55 font-bold mb-1.5">
                    {HOME_SCRAPBOOK_COPY.programsTitle}
                  </h4>
                  <ul className="space-y-1 text-[#0B0B0D]/85">
                    {HOME_SCRAPBOOK_COPY.programs.map((item) => (
                      <li key={item} className="flex items-center gap-1.5">
                        <span className="text-[#0B0B0D]/45 font-bold">▪</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="pt-2.5 border-t border-dotted border-[#0B0B0D]/28 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#0B0B0D]/75">
                  <span className="font-mono text-[10px] tracking-[0.18em] text-[#0B0B0D]/50 font-bold">
                    {HOME_SCRAPBOOK_COPY.hobbiesTitle}
                  </span>
                  {HOME_SCRAPBOOK_COPY.hobbies.map((hobby) => (
                    <span key={hobby}>· {hobby}</span>
                  ))}
                </div>
                <span className="font-mono text-[10px] text-[#0B0B0D]/45">
                  SIGN / {HOME_SCRAPBOOK_COPY.signature}
                </span>
              </div>
            </div>
          </div>

          {/* Quiet bottom hint */}
          <div className="mt-5 pt-3 border-t border-[#0B0B0D]/16 flex items-center justify-between gap-4 font-mono text-[9.5px] tracking-[0.16em] text-[#0B0B0D]/50 uppercase">
            <span>DEEP-SEA EXPEDITION · ARCHIVE RECORD</span>
            <span>ESC / 바깥 클릭으로 다시 접기</span>
          </div>
        </div>
      </div>
    </div>
  );
};
