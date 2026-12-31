import React, { useEffect, useRef, useState } from 'react';
import { Check, Edit3, ExternalLink, RotateCcw, Upload, X } from 'lucide-react';
import { readUploadedFileAsDataUrl } from '../utils/lineArtProcessor';
import { CatLoader } from './CatLoader';
import {
  saveLetterIntroToFirestore,
  subscribeLetterIntro,
} from '../firebase/archiveRepo';
import { useResolvedFsMedia } from '../hooks/useLazyMediaUrl';

export interface LetterIntroProfile {
  envelopeTag: string;
  envelopeQuote: string;
  ribbonText: string;
  headerLine: string;
  dateLine: string;
  nickname: string;
  bio: string;
  contactLabel: string;
  contactUrl: string;
  keywords: string;
  stampImage: string;
}

const STORAGE_KEY = 'bianco_letter_intro_v1';
const DEFAULT_STAMP_IMG =
  '/assets/aistudio/19291e2020c43e89b57fdf7e90e8fa59_4362d11f.jpg';

const DEFAULT_LETTER_PROFILE: LetterIntroProfile = {
  envelopeTag: '(2026)  ·  [PERSONAL ARCHIVE]',
  envelopeQuote: 'Archive of Bianco',
  ribbonText: 'Bianco',
  headerLine: 'BIANCO ARCHIVE DOSSIER',
  dateLine: '2026.12.30 (Wed)',
  nickname: 'Bianco',
  bio: '오래된 청사진과 만년필 잉크, 차분하게 남아 있는 문장들을 모으는 개인 페어·로그 아카이브입니다. 편지지를 클릭해 편집 모드에서 자기소개와 연락처, 우표 이미지를 자유롭게 바꿔 보세요.',
  contactLabel: '@bianco_archive',
  contactUrl: '',
  keywords: '#청사진 #만년필블루 #에디토리얼 #페어아카이브',
  stampImage: DEFAULT_STAMP_IMG,
};

function loadLetterProfile(): LetterIntroProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_LETTER_PROFILE;
    const parsed = JSON.parse(raw) as Partial<LetterIntroProfile>;
    return { ...DEFAULT_LETTER_PROFILE, ...parsed };
  } catch {
    return DEFAULT_LETTER_PROFILE;
  }
}

interface LetterIntroModalProps {
  open: boolean;
  onClose: () => void;
  inkColor?: string;
  canEdit?: boolean;
}

/**
 * Reference-inspired Open Pastel-Blue Envelope + Protruding Cream Letter Card Modal.
 * Slides gracefully down from top to center on Bianco click with spring easing,
 * serrated vintage postage stamp (uploadable by admin), repeating thin script ribbon, and inline edit mode.
 */
export const LetterIntroModal: React.FC<LetterIntroModalProps> = ({
  open,
  onClose,
  inkColor = '#1E3A8A',
  canEdit = false,
}) => {
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [stampUploading, setStampUploading] = useState(false);
  const [profile, setProfile] = useState<LetterIntroProfile>(() => DEFAULT_LETTER_PROFILE);
  const [savedFlag, setSavedFlag] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const stampInputRef = useRef<HTMLInputElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const savedTimerRef = useRef<number | null>(null);
  const cloudTimerRef = useRef<number | null>(null);
  const latestProfileRef = useRef<LetterIntroProfile>(profile);
  const lastSavedProfileRef = useRef<LetterIntroProfile>(profile);
  const dirtyRef = useRef(false);
  const isAdminRef = useRef(canEdit);

  useEffect(() => {
    isAdminRef.current = canEdit;
  }, [canEdit]);

  useEffect(() => {
    latestProfileRef.current = profile;
  }, [profile]);

  const resolvedStampUrl = useResolvedFsMedia(profile.stampImage || DEFAULT_STAMP_IMG, 'thumb');

  // Ensure editing turns off if not admin
  useEffect(() => {
    if (!canEdit && editing) setEditing(false);
  }, [canEdit, editing]);

  // Real-time subscription backed by Firestore local cache (single listener, never duplicates on login)
  useEffect(() => {
    const unsubscribe = subscribeLetterIntro(
      (remote) => {
        if (dirtyRef.current) return;
        if (remote) {
          const next = { ...DEFAULT_LETTER_PROFILE, ...remote };
          setProfile(next);
          lastSavedProfileRef.current = next;
        } else if (isAdminRef.current) {
          const local = loadLetterProfile();
          setProfile(local);
          lastSavedProfileRef.current = local;
        } else {
          setProfile(DEFAULT_LETTER_PROFILE);
          lastSavedProfileRef.current = DEFAULT_LETTER_PROFILE;
        }
      },
      () => {
        if (dirtyRef.current) return;
        setProfile(isAdminRef.current ? loadLetterProfile() : DEFAULT_LETTER_PROFILE);
      }
    );
    return () => unsubscribe();
  }, []);

  // Sync mount/unmount with slide-out exit animation
  useEffect(() => {
    if (open) {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
      setRendered(true);
      setClosing(false);
      return;
    }
    if (rendered && !closing) {
      setClosing(true);
      closeTimerRef.current = window.setTimeout(() => {
        setRendered(false);
        setClosing(false);
        setEditing(false);
      }, 420);
    }
  }, [open, rendered, closing]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
      if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current);
      if (cloudTimerRef.current !== null) window.clearTimeout(cloudTimerRef.current);
    };
  }, []);

  // Close cleanly on Escape key (flush pending save if dirty)
  useEffect(() => {
    if (!rendered) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (canEdit && dirtyRef.current) {
          if (cloudTimerRef.current !== null) {
            window.clearTimeout(cloudTimerRef.current);
            cloudTimerRef.current = null;
          }
          dirtyRef.current = false;
          saveLetterIntroToFirestore(latestProfileRef.current).catch((err) => {
            console.error('Failed to save letter intro to Firestore:', err);
          });
        }
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [rendered, onClose, canEdit]);

  const commitCloudSave = (target: LetterIntroProfile) => {
    const rollbackTo = lastSavedProfileRef.current;
    saveLetterIntroToFirestore(target)
      .then((saved) => {
        lastSavedProfileRef.current = saved;
        setProfile((cur) => (cur.stampImage !== saved.stampImage ? { ...cur, stampImage: saved.stampImage } : cur));
        setSavedFlag(true);
        if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current);
        savedTimerRef.current = window.setTimeout(() => setSavedFlag(false), 1400);
      })
      .catch((err) => {
        console.error('Failed to save letter intro to Firestore:', err);
        // Roll back optimistic edit on failure and inform user
        setProfile(rollbackTo);
        latestProfileRef.current = rollbackTo;
        setSaveError(
          err instanceof Error ? `${err.message} (변경 사항을 되돌렸습니다.)` : '서버 저장에 실패하여 변경 사항을 되돌렸습니다.'
        );
      });
  };

  const flushCloudSave = () => {
    if (!canEdit || !dirtyRef.current) return;
    if (cloudTimerRef.current !== null) {
      window.clearTimeout(cloudTimerRef.current);
      cloudTimerRef.current = null;
    }
    dirtyRef.current = false;
    setSaveError(null);
    commitCloudSave(latestProfileRef.current);
  };

  const queueCloudSave = (next: LetterIntroProfile) => {
    if (!canEdit) return;
    latestProfileRef.current = next;
    dirtyRef.current = true;
    setSaveError(null);
    if (cloudTimerRef.current !== null) window.clearTimeout(cloudTimerRef.current);
    cloudTimerRef.current = window.setTimeout(() => {
      cloudTimerRef.current = null;
      dirtyRef.current = false;
      commitCloudSave(next);
    }, 600);
  };

  const handleToggleEditing = () => {
    if (!canEdit) return;
    if (editing) {
      flushCloudSave();
      setEditing(false);
    } else {
      setSaveError(null);
      setEditing(true);
    }
  };

  const handleClose = () => {
    flushCloudSave();
    onClose();
  };

  const updateField = <K extends keyof LetterIntroProfile>(
    key: K,
    value: LetterIntroProfile[K]
  ) => {
    if (!canEdit) return;
    setProfile((prev) => {
      const next = { ...prev, [key]: value };
      queueCloudSave(next);
      return next;
    });
  };

  const handleStampUpload = async (file: File | null) => {
    if (!canEdit || !file || !file.type.startsWith('image/')) return;
    setStampUploading(true);
    try {
      const dataUrl = await readUploadedFileAsDataUrl(file, 480, 0.88);
      updateField('stampImage', dataUrl);
    } finally {
      setStampUploading(false);
    }
  };

  const handleReset = () => {
    if (!canEdit) return;
    setProfile(DEFAULT_LETTER_PROFILE);
    queueCloudSave(DEFAULT_LETTER_PROFILE);
  };

  if (!rendered) return null;

  const safeHref =
    profile.contactUrl.trim().startsWith('http://') ||
    profile.contactUrl.trim().startsWith('https://') ||
    profile.contactUrl.trim().startsWith('mailto:')
      ? profile.contactUrl.trim()
      : null;

  const ribbonCopies = Array.from({ length: 7 });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bianco 자기소개 편지"
      className={`fixed inset-0 z-[150] flex items-center justify-center p-4 sm:p-6 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] overflow-y-auto ${
        closing ? 'pointer-events-none' : ''
      }`}
    >
      {/* Dimmed + blurred editorial backdrop (click outside to slide envelope back up) */}
      <div
        onClick={handleClose}
        className={`fixed inset-0 bg-[#0F1B33]/38 backdrop-blur-[5px] ${
          closing ? 'letter-backdrop-out' : 'letter-backdrop-in'
        }`}
      />

      {/* Hidden paper noise filter for tactile envelope grain */}
      <svg className="sr-only" aria-hidden="true" width="0" height="0">
        <defs>
          <filter id="envelope-paper-noise" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.78"
              numOctaves="3"
              seed="23"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>
      </svg>

      {/* Sliding Open Envelope + Protruding Letter Card Assembly */}
      <div
        className={`relative z-10 w-full max-w-[540px] my-auto pt-14 sm:pt-16 pb-4 ${
          closing ? 'envelope-slide-out' : 'envelope-slide-in'
        }`}
      >
        {/* Subtle floating utility controls right above top edge of letter */}
        <div className="absolute top-1 right-0 z-50 flex items-center gap-1.5">
          {canEdit && savedFlag && (
            <span className="inline-flex items-center gap-1 px-2 py-1 bg-[#1E3A8A]/90 text-[#F7F6F2] font-ibm-mono text-[9px] tracking-[0.08em]">
              <Check className="w-2.5 h-2.5" />
              저장됨
            </span>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={handleToggleEditing}
              className={`inline-flex items-center gap-1 px-2.5 py-1 border font-ibm-mono text-[10px] font-medium tracking-[0.08em] cursor-pointer transition-colors ${
                editing
                  ? 'bg-[#1E3A8A] text-[#F7F6F2] border-[#1E3A8A]'
                  : 'bg-[#FCFBF7]/92 text-[#1E3A8A] border-[#1E3A8A]/35 hover:bg-[#FCFBF7]'
              }`}
            >
              <Edit3 className="w-3 h-3" />
              <span>{editing ? '완료' : '편집'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleClose}
            aria-label="편지 닫기"
            className="w-7 h-7 flex items-center justify-center bg-[#FCFBF7]/92 text-[#1E3A8A] border border-[#1E3A8A]/35 hover:bg-[#1E3A8A] hover:text-[#F7F6F2] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* ===== ENVELOPE STAGE (Back Flap -> Letter Card -> Front V-Pocket) ===== */}
        <div className="relative w-full drop-shadow-[0_30px_58px_rgba(12,24,48,0.34)]">
          {/* 1. Back Open Triangular Envelope Flap */}
          <svg
            aria-hidden="true"
            viewBox="0 0 540 240"
            className="pointer-events-none w-[98%] mx-auto h-auto -mb-[142px] sm:-mb-[162px] block relative z-0"
          >
            <defs>
              <linearGradient id="envBackFlapGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#D6E4EA" />
                <stop offset="100%" stopColor="#B8CCD4" />
              </linearGradient>
            </defs>
            <path
              d="M 10 236 L 250 18 Q 270 2 290 18 L 530 236 Z"
              fill="url(#envBackFlapGrad)"
            />
            <path
              d="M 10 236 L 250 18 Q 270 2 290 18 L 530 236"
              fill="none"
              stroke="rgba(30,58,138,0.12)"
              strokeWidth="1.2"
            />
          </svg>

          {/* 2. Protruding Cream Letter Card inside the Envelope */}
          <div
            className={`relative z-10 w-[87%] mx-auto bg-[#FCFBF7] text-[#1E293B] border border-[#1E3A8A]/14 shadow-[0_14px_30px_-10px_rgba(15,23,42,0.22)] px-6 sm:px-9 pt-5 letter-card-emerge ${
              editing ? 'pb-36 sm:pb-44' : 'pb-24 sm:pb-28'
            }`}
          >
            {/* Subtle paper fiber noise over letter card */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-[0.04]"
              style={{ filter: 'url(#envelope-paper-noise)', backgroundColor: '#7A7265' }}
            />

            {/* Top repeating thin cursive script ribbon decoration */}
            <div
              aria-hidden="true"
              style={{ color: inkColor }}
              className="relative flex items-center justify-center gap-2 overflow-hidden whitespace-nowrap font-script text-[13px] opacity-72 mb-3 select-none"
            >
              {ribbonCopies.map((_, idx) => (
                <React.Fragment key={idx}>
                  <span className="tracking-[0.02em]">{profile.ribbonText || 'Bianco'}</span>
                  {idx < ribbonCopies.length - 1 && (
                    <span className="text-[8px] opacity-65">★</span>
                  )}
                </React.Fragment>
              ))}
            </div>

            {/* Vintage Perforated Postage Stamp on Upper-Right Edge (uploadable!) */}
            <div className="absolute -right-7 sm:-right-10 top-14 sm:top-16 z-40 rotate-[11deg]">
              {/* Tiny translucent clip/bread-tab holding the stamp */}
              <div
                aria-hidden="true"
                className="w-6 h-4 mx-auto -mb-1.5 relative z-20 rounded-[2px] bg-[#E8EEF2]/92 border border-[#1E3A8A]/18 shadow-sm flex items-end justify-center pb-[1px]"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#B5C6D2]/90" />
              </div>

              {canEdit ? (
                <>
                  <button
                    type="button"
                    onClick={() => stampInputRef.current?.click()}
                    title="클릭하여 우표 이미지 교체"
                    className="group/stamp relative block w-[74px] h-[82px] sm:w-[84px] sm:h-[92px] vintage-stamp-edge cursor-pointer transition-transform hover:scale-105"
                  >
                    {stampUploading ? (
                      <div className="w-full h-full flex items-center justify-center bg-[#F7F6F2]">
                        <CatLoader variant="inline" size="sm" label="" inkColor={inkColor} />
                      </div>
                    ) : (
                      <img
                        src={resolvedStampUrl || DEFAULT_STAMP_IMG}
                        alt="빈티지 우표"
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover block"
                      />
                    )}
                    <span className="absolute inset-0 bg-[#1E3A8A]/58 text-[#F7F6F2] opacity-0 group-hover/stamp:opacity-100 transition-opacity flex flex-col items-center justify-center gap-0.5 font-ibm-mono text-[8.5px] tracking-[0.06em]">
                      <Upload className="w-3 h-3" />
                      우표 교체
                    </span>
                  </button>
                  <input
                    ref={stampInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      handleStampUpload(e.target.files?.[0] ?? null).catch(() => {});
                      e.target.value = '';
                    }}
                  />
                </>
              ) : (
                <div className="relative block w-[74px] h-[82px] sm:w-[84px] sm:h-[92px] vintage-stamp-edge">
                  <img
                    src={resolvedStampUrl || DEFAULT_STAMP_IMG}
                    alt="빈티지 우표"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover block"
                  />
                </div>
              )}
            </div>

            {/* Letter Header & Date */}
            <div className="relative text-center space-y-1 mb-4">
              {editing ? (
                <div className="flex flex-col items-center gap-1">
                  <input
                    type="text"
                    value={profile.headerLine}
                    onChange={(e) => updateField('headerLine', e.target.value)}
                    aria-label="편지 상단 제목"
                    className="w-full text-center bg-transparent border-b border-dashed border-[#1E3A8A]/35 font-playfair text-[13px] tracking-[0.14em] text-[#1E3A8A] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={profile.dateLine}
                    onChange={(e) => updateField('dateLine', e.target.value)}
                    aria-label="날짜 문구"
                    className="w-40 text-center bg-transparent border-b border-dashed border-[#1E3A8A]/25 font-ibm-mono text-[10px] text-[#475569] focus:outline-none"
                  />
                </div>
              ) : (
                <>
                  <p
                    style={{ color: inkColor }}
                    className="font-playfair text-[12px] sm:text-[13.5px] tracking-[0.14em] uppercase opacity-88"
                  >
                    {profile.headerLine}
                  </p>
                  <p className="font-ibm-mono text-[10px] tracking-[0.12em] text-[#475569]">
                    {profile.dateLine}
                  </p>
                </>
              )}
            </div>

            {/* Editorial Serif Nickname Title */}
            <div className="relative text-center my-3 sm:my-4">
              {editing ? (
                <input
                  type="text"
                  value={profile.nickname}
                  onChange={(e) => updateField('nickname', e.target.value)}
                  placeholder="닉네임"
                  aria-label="닉네임"
                  style={{ color: inkColor }}
                  className="w-full text-center bg-transparent border-b border-dashed border-[#1E3A8A]/40 font-playfair italic font-bold text-[2.2rem] sm:text-[2.7rem] leading-[1.06] tracking-[-0.02em] focus:outline-none"
                />
              ) : (
                <h2
                  style={{ color: inkColor }}
                  className="font-playfair italic font-bold text-[2.3rem] sm:text-[2.85rem] leading-[1.02] tracking-[-0.02em]"
                >
                  {profile.nickname || 'Bianco'}
                </h2>
              )}
            </div>

            {/* Self-Introduction Bio */}
            <div className="relative z-30 max-w-[380px] mx-auto text-center space-y-3">
              {canEdit && saveError && (
                <p className="text-[11px] text-[#991B1B] bg-[#FEF2F2] border border-[#FCA5A5] px-2.5 py-1.5 text-left break-words">
                  저장 실패: {saveError}
                </p>
              )}
              {editing ? (
                <label className="block text-left space-y-1">
                  <span className="block font-ibm-mono text-[9.5px] tracking-[0.12em] uppercase text-[#1E3A8A]/70 text-center">
                    자기소개
                  </span>
                  <textarea
                    value={profile.bio}
                    onChange={(e) => updateField('bio', e.target.value)}
                    rows={5}
                    placeholder="자기소개 문구를 입력하세요."
                    aria-label="자기소개 글"
                    className="w-full min-h-[112px] px-3 py-2 bg-[#F7F6F2] border border-dashed border-[#1E3A8A]/35 text-[12.5px] leading-[1.7] text-[#1E293B] text-center resize-y focus:outline-none focus:border-[#1D4ED8]"
                  />
                </label>
              ) : (
                <p className="text-[12.5px] sm:text-[13px] leading-[1.75] text-[#273347] whitespace-pre-line">
                  {profile.bio}
                </p>
              )}

              {/* Taste Keywords */}
              {editing ? (
                <input
                  type="text"
                  value={profile.keywords}
                  onChange={(e) => updateField('keywords', e.target.value)}
                  placeholder="#키워드1 #키워드2"
                  aria-label="취향 키워드"
                  className="w-full text-center px-2 py-1 bg-transparent border-b border-dashed border-[#1E3A8A]/25 font-ibm-mono text-[10.5px] text-[#1E3A8A] focus:outline-none"
                />
              ) : (
                profile.keywords && (
                  <p
                    style={{ color: inkColor }}
                    className="font-ibm-mono text-[10px] sm:text-[10.5px] tracking-[0.08em] opacity-80"
                  >
                    {profile.keywords}
                  </p>
                )
              )}

              {/* SNS / Contact Link */}
              {editing ? (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <input
                    type="text"
                    value={profile.contactLabel}
                    onChange={(e) => updateField('contactLabel', e.target.value)}
                    placeholder="SNS 아이디 / 라벨"
                    aria-label="연락처 라벨"
                    className="px-2 py-1 bg-[#F7F6F2] border border-dashed border-[#1E3A8A]/25 font-ibm-mono text-[10px] text-[#1E293B] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={profile.contactUrl}
                    onChange={(e) => updateField('contactUrl', e.target.value)}
                    placeholder="https:// 또는 mailto:"
                    aria-label="연락처 링크 URL"
                    className="px-2 py-1 bg-[#F7F6F2] border border-dashed border-[#1E3A8A]/25 font-ibm-mono text-[10px] text-[#1E293B] focus:outline-none"
                  />
                </div>
              ) : (
                profile.contactLabel &&
                (safeHref ? (
                  <a
                    href={safeHref}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: inkColor }}
                    className="inline-flex items-center gap-1 pt-0.5 font-ibm-mono text-[10.5px] tracking-[0.1em] underline underline-offset-4 hover:opacity-75 transition-opacity"
                  >
                    <span>{profile.contactLabel}</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                ) : (
                  <p
                    style={{ color: inkColor }}
                    className="pt-0.5 font-ibm-mono text-[10.5px] tracking-[0.1em] opacity-72"
                  >
                    {profile.contactLabel}
                  </p>
                ))
              )}

              {canEdit && !editing && (
                <div className="pt-2 flex justify-center">
                  <button
                    type="button"
                    onClick={handleToggleEditing}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#EFF6FF] border border-[#1E3A8A]/30 text-[#1E3A8A] font-ibm-mono text-[10px] font-medium tracking-[0.08em] hover:bg-[#1E3A8A] hover:text-[#F7F6F2] transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>자기소개 수정</span>
                  </button>
                </div>
              )}

              {editing && (
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                  <input
                    type="text"
                    value={profile.ribbonText}
                    onChange={(e) => updateField('ribbonText', e.target.value)}
                    placeholder="상단 리본 문구"
                    aria-label="상단 필기체 리본 문구"
                    className="w-28 text-center px-2 py-1 bg-[#F7F6F2] border border-dashed border-[#1E3A8A]/25 font-script text-[13px] text-[#1E3A8A] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleToggleEditing}
                    className="inline-flex items-center gap-1 px-3 py-1 bg-[#1E3A8A] text-[#F7F6F2] font-ibm-mono text-[10px] font-medium tracking-[0.06em] hover:bg-[#1D4ED8] cursor-pointer transition-colors"
                  >
                    <Check className="w-3 h-3" />
                    <span>저장 · 완료</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1 font-ibm-mono text-[9.5px] text-[#64748B] hover:text-[#9E2A2B] cursor-pointer"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    초기화
                  </button>
                </div>
              )}
            </div>

            {/* Subtle repeating bottom cursive line peeking right behind the front pocket edge */}
            <div
              aria-hidden="true"
              style={{ color: inkColor }}
              className="absolute bottom-14 sm:bottom-16 inset-x-0 flex items-center justify-center gap-2 overflow-hidden whitespace-nowrap font-script text-[12px] opacity-55 select-none pointer-events-none"
            >
              {ribbonCopies.map((_, idx) => (
                <React.Fragment key={idx}>
                  <span>{profile.ribbonText || 'Bianco'}</span>
                  {idx < ribbonCopies.length - 1 && <span className="text-[7px]">★</span>}
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* 3. Front Folded Pastel-Blue Envelope V-Pocket (overlaps lower part of letter card) */}
          <div className="relative z-20 -mt-[118px] sm:-mt-[134px] w-full envelope-paper-texture overflow-hidden">
            {/* Tactile SVG fold creases mimicking real glued diagonal envelope flaps */}
            <svg
              aria-hidden="true"
              viewBox="0 0 540 245"
              preserveAspectRatio="none"
              className="w-full h-[185px] sm:h-[218px] block"
            >
              {/* Soft inner cutout shading revealing the protruding cream card in the upper V */}
              <polygon points="0,0 270,136 540,0" fill="rgba(252,251,247,0)" />

              {/* Left diagonal flap */}
              <polygon
                points="0,0 270,136 0,245"
                fill="rgba(218,232,238,0.88)"
              />
              {/* Right diagonal flap */}
              <polygon
                points="540,0 270,136 540,245"
                fill="rgba(202,220,228,0.88)"
              />
              {/* Bottom triangle overlapping flaps slightly */}
              <polygon
                points="0,245 270,116 540,245"
                fill="rgba(210,226,232,0.96)"
              />
              {/* Fine crease ink highlights */}
              <polyline
                points="0,0 270,136 540,0"
                fill="none"
                stroke="rgba(30,58,138,0.12)"
                strokeWidth="1.2"
              />
              <polyline
                points="0,245 270,116 540,245"
                fill="none"
                stroke="rgba(255,255,255,0.65)"
                strokeWidth="1.2"
              />
            </svg>

            {/* Fine grain overlay on front pocket */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-[0.06]"
              style={{ filter: 'url(#envelope-paper-noise)', backgroundColor: '#4A6178' }}
            />

            {/* Envelope Front Typography: Tiny mono tag + graceful cursive phrase (editable!) */}
            <div className="absolute inset-x-0 bottom-5 sm:bottom-7 z-30 flex flex-col items-center text-center px-6">
              {editing ? (
                <>
                  <input
                    type="text"
                    value={profile.envelopeTag}
                    onChange={(e) => updateField('envelopeTag', e.target.value)}
                    aria-label="봉투 상단 태그"
                    className="w-56 text-center bg-transparent border-b border-dashed border-[#1E3A8A]/35 font-ibm-mono text-[9.5px] tracking-[0.14em] text-[#1E3A8A] mb-1 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={profile.envelopeQuote}
                    onChange={(e) => updateField('envelopeQuote', e.target.value)}
                    aria-label="봉투 전면 문구"
                    style={{ color: inkColor }}
                    className="w-full max-w-[340px] text-center bg-transparent border-b border-dashed border-[#1E3A8A]/40 font-playfair italic text-[1.95rem] sm:text-[2.4rem] leading-tight focus:outline-none"
                  />
                </>
              ) : (
                <>
                  <span
                    style={{ color: inkColor }}
                    className="font-ibm-mono text-[9px] sm:text-[9.5px] tracking-[0.18em] uppercase opacity-72 mb-0.5"
                  >
                    {profile.envelopeTag}
                  </span>
                  <span
                    style={{ color: inkColor }}
                    className="font-playfair italic font-normal text-[2rem] sm:text-[2.6rem] leading-[1.05] tracking-[-0.015em]"
                  >
                    {profile.envelopeQuote}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Quiet hint beneath envelope */}
        <p className="mt-4 text-center font-ibm-mono text-[10px] tracking-[0.16em] text-[#F7F6F2]/85 select-none">
          바깥 영역을 누르거나 ESC를 눌러 편지를 덮습니다
        </p>
      </div>
    </div>
  );
};
