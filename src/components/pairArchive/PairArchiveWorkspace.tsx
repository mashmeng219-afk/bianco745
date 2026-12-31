import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, RotateCcw, Upload, X } from 'lucide-react';
import {
  PAIR_THEME_PRESETS,
  PairArchiveItem,
  PairCharacterSheet,
  PairObjects,
  PairThemeColors,
  PairThemePresetKey,
} from '../../pairArchive/types';
import {
  createEmptyCharacter,
  createEmptyObjects,
  INITIAL_PAIR_ARCHIVE,
} from '../../pairArchive/seedPairs';
import {
  fileToOptimizedDataUrl,
  generatePairId,
  loadPairsFromStorage,
} from '../../pairArchive/storage';
import { PairStageFolder } from './PairStageFolder';
import { PairStampOverlay } from './PairStampOverlay';
import { useAuth } from '../../firebase/authContext';
import {
  deletePairArchiveItemFromFirestore,
  savePairArchiveItemToFirestore,
  subscribePairArchive,
} from '../../firebase/archiveRepo';

const PairDetailSheet = lazy(() =>
  import('./PairDetailSheet').then((m) => ({ default: m.PairDetailSheet }))
);

const OBJECT_SLOT_LABELS: { key: keyof PairObjects; label: string; hint: string }[] = [
  { key: 'folderImage', label: '서류철 이미지', hint: 'folderImage' },
  { key: 'documentImage', label: '문서 용지 배경', hint: 'documentImage' },
  { key: 'memoImage', label: '겹쳐진 메모지', hint: 'memoImage' },
  { key: 'receiptImage', label: '영수증 / 라벨', hint: 'receiptImage' },
  { key: 'clipImage', label: '클립 오브제', hint: 'clipImage' },
  { key: 'stampImage', label: '잉크 도장 PNG', hint: 'stampImage' },
  { key: 'tapeImage', label: '실링 / 테이프 PNG', hint: 'tapeImage' },
  { key: 'polaroidImageA', label: '표지 사진 A', hint: 'polaroidImageA' },
  { key: 'polaroidImageB', label: '표지 사진 B', hint: 'polaroidImageB' },
  { key: 'openFolderBgImage', label: '상세 펼친 서류철 배경', hint: 'openFolderBgImage' },
];

export const PairArchiveWorkspace: React.FC = () => {
  const { isAdmin } = useAuth();
  const [pairs, setPairs] = useState<PairArchiveItem[]>(() => INITIAL_PAIR_ARCHIVE);
  const [activeIndex, setActiveIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState<'next' | 'prev' | null>(null);
  const [stage, setStage] = useState<'list' | 'detail'>('list');
  const [transitionPhase, setTransitionPhase] = useState<'idle' | 'stamping' | 'zooming'>('idle');
  const [editing, setEditing] = useState(false);

  const [themeOpen, setThemeOpen] = useState(false);
  const [objectsOpen, setObjectsOpen] = useState(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  const isAdminRef = useRef(isAdmin);
  const pairsRef = useRef(pairs);
  const lastSavedByIdRef = useRef<Map<string, PairArchiveItem>>(new Map());
  const dirtyIdsRef = useRef<Set<string>>(new Set());
  const stampTimerRef = useRef<number | null>(null);
  const zoomTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const cloudSyncTimerRef = useRef<number | null>(null);

  useEffect(() => {
    isAdminRef.current = isAdmin;
  }, [isAdmin]);

  useEffect(() => {
    pairsRef.current = pairs;
  }, [pairs]);

  const safeIndex = Math.max(0, Math.min(activeIndex, Math.max(0, pairs.length - 1)));
  const activePair = pairs[safeIndex] ?? pairs[0];

  // Force all edit surfaces closed if not verified admin
  useEffect(() => {
    if (!isAdmin) {
      if (editing) setEditing(false);
      if (themeOpen) setThemeOpen(false);
      if (objectsOpen) setObjectsOpen(false);
    }
  }, [isAdmin, editing, themeOpen, objectsOpen]);

  // Single real-time subscription backed by Firestore local cache (zero duplicate reads)
  useEffect(() => {
    const unsubscribe = subscribePairArchive(
      (remote) => {
        if (dirtyIdsRef.current.size > 0) return;
        if (remote && remote.length > 0) {
          setPairs(remote);
          const nextMap = new Map<string, PairArchiveItem>();
          remote.forEach((p) => nextMap.set(p.id, p));
          lastSavedByIdRef.current = nextMap;
        } else if (isAdminRef.current) {
          const local = loadPairsFromStorage();
          setPairs(local);
          const nextMap = new Map<string, PairArchiveItem>();
          local.forEach((p) => nextMap.set(p.id, p));
          lastSavedByIdRef.current = nextMap;
        } else {
          setPairs(INITIAL_PAIR_ARCHIVE);
        }
      },
      () => {
        if (dirtyIdsRef.current.size > 0) return;
        if (isAdminRef.current) {
          setPairs(loadPairsFromStorage());
        }
      }
    );
    return () => unsubscribe();
  }, []);

  // Save ONLY dirty items to Firestore with optimistic rollback on failure
  const flushDirtyPairs = useCallback(() => {
    if (!isAdminRef.current || dirtyIdsRef.current.size === 0) return;
    const idsToSave = Array.from(dirtyIdsRef.current);
    dirtyIdsRef.current.clear();

    const currentPairs = pairsRef.current;
    idsToSave.forEach((id) => {
      const idx = currentPairs.findIndex((p) => p.id === id);
      if (idx < 0) return;
      const target = currentPairs[idx];
      const rollback = lastSavedByIdRef.current.get(id);

      savePairArchiveItemToFirestore(target, idx)
        .then((saved) => {
          lastSavedByIdRef.current.set(id, saved);
          setPairs((prev) =>
            prev.map((item) => {
              if (item.id !== id) return item;
              if (item.updatedAt !== target.updatedAt) return item;
              return saved;
            })
          );
          setStorageWarning(null);
          setSavedToast(true);
          if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
          toastTimerRef.current = window.setTimeout(() => setSavedToast(false), 1400);
        })
        .catch((err) => {
          if (rollback) {
            setPairs((prev) => prev.map((item) => (item.id === id ? rollback : item)));
          }
          setStorageWarning(
            err instanceof Error
              ? `저장 실패: ${err.message} (변경 사항을 되돌렸습니다.)`
              : '서버 저장에 실패하여 변경 사항을 되돌렸습니다.'
          );
        });
    });
  }, []);

  const markPairDirty = useCallback(
    (id: string) => {
      if (!isAdminRef.current) return;
      dirtyIdsRef.current.add(id);
      if (cloudSyncTimerRef.current) window.clearTimeout(cloudSyncTimerRef.current);
      cloudSyncTimerRef.current = window.setTimeout(() => {
        cloudSyncTimerRef.current = null;
        flushDirtyPairs();
      }, 600);
    },
    [flushDirtyPairs]
  );

  // Clear timers on unmount
  useEffect(() => {
    return () => {
      if (stampTimerRef.current) window.clearTimeout(stampTimerRef.current);
      if (zoomTimerRef.current) window.clearTimeout(zoomTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (cloudSyncTimerRef.current) window.clearTimeout(cloudSyncTimerRef.current);
    };
  }, []);

  // Keyboard navigation: Left/Right arrows switch pairs in Stage 1; ESC closes popovers or Stage 3
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (e.key === 'Escape') {
        if (themeOpen) {
          setThemeOpen(false);
        } else if (objectsOpen) {
          setObjectsOpen(false);
        } else if (stage === 'detail') {
          setStage('list');
        }
        return;
      }

      if (isTyping || stage !== 'list' || transitionPhase !== 'idle' || pairs.length <= 1) return;

      if (e.key === 'ArrowRight') {
        setSlideDirection('next');
        setActiveIndex((prev) => (prev + 1) % pairs.length);
      } else if (e.key === 'ArrowLeft') {
        setSlideDirection('prev');
        setActiveIndex((prev) => (prev - 1 + pairs.length) % pairs.length);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, transitionPhase, pairs.length, themeOpen, objectsOpen]);

  const handleChangeIndex = (nextIdx: number, dir: 'next' | 'prev') => {
    if (transitionPhase !== 'idle') return;
    setSlideDirection(dir);
    setActiveIndex(nextIdx);
  };

  // Stage 2: Red Ink Stamp Thump (~520ms) -> Zoom-in Exit (~440ms) -> Stage 3 Open
  const handleOpenFolder = () => {
    if (transitionPhase !== 'idle') return;
    setThemeOpen(false);
    setObjectsOpen(false);
    setTransitionPhase('stamping');

    stampTimerRef.current = window.setTimeout(() => {
      setTransitionPhase('zooming');
      zoomTimerRef.current = window.setTimeout(() => {
        setStage('detail');
        setTransitionPhase('idle');
      }, 440);
    }, 520);
  };

  const handleUpdatePair = (patch: Partial<PairArchiveItem>) => {
    if (!activePair) return;
    const now = new Date().toISOString();
    markPairDirty(activePair.id);
    setPairs((prev) =>
      prev.map((p) => (p.id === activePair.id ? { ...p, ...patch, updatedAt: now } : p))
    );
  };

  const handleUpdateTheme = (nextTheme: PairThemeColors) => {
    handleUpdatePair({ theme: nextTheme });
  };

  const handleUpdateObjects = (patch: Partial<PairObjects>) => {
    if (!activePair) return;
    handleUpdatePair({
      objects: { ...activePair.objects, ...patch },
    });
  };

  const handleUpdateCharacter = (side: 'A' | 'B', patch: Partial<PairCharacterSheet>) => {
    if (!activePair) return;
    if (side === 'A') {
      handleUpdatePair({ characterA: { ...activePair.characterA, ...patch } });
    } else {
      handleUpdatePair({ characterB: { ...activePair.characterB, ...patch } });
    }
  };

  const handleAddPair = () => {
    const num = pairs.length + 1;
    const presetKeys = Object.keys(PAIR_THEME_PRESETS) as Exclude<PairThemePresetKey, 'custom'>[];
    const presetKey = presetKeys[pairs.length % presetKeys.length];
    const preset = PAIR_THEME_PRESETS[presetKey];
    const newPair: PairArchiveItem = {
      id: generatePairId(),
      code: `PAIR ${String(num).padStart(2, '0')}`,
      yearLabel: String(new Date().getFullYear()),
      title: `Untitled ${String(num).padStart(2, '0')}`,
      subtitle: `Archival File · ${preset.label}`,
      stampText: 'CONFIDENTIAL',
      dateLabel: new Date()
        .toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
        .toUpperCase(),
      archiveNote: '새로 추가된 페어 파일입니다. 편집 모드에서 제목, 설명, 캐릭터 정보를 입력해 보세요.',
      theme: { ...preset.colors },
      objects: createEmptyObjects(),
      characterA: createEmptyCharacter({ koreanName: '캐릭터 A', englishName: 'Subject A' }),
      characterB: createEmptyCharacter({ koreanName: '캐릭터 B', englishName: 'Subject B' }),
      updatedAt: new Date().toISOString(),
    };
    const nextIdx = pairs.length;
    setPairs((prev) => [...prev, newPair]);
    markPairDirty(newPair.id);
    setSlideDirection('next');
    setActiveIndex(nextIdx);
    setEditing(true);
    setStage('list');
  };

  const handleDeletePair = (id: string) => {
    if (!isAdmin || pairs.length <= 1) return;
    const snapshot = pairs;
    dirtyIdsRef.current.delete(id);
    setPairs((prev) => prev.filter((p) => p.id !== id));
    setActiveIndex((prev) => Math.max(0, Math.min(prev, pairs.length - 2)));
    deletePairArchiveItemFromFirestore(id)
      .then(() => {
        lastSavedByIdRef.current.delete(id);
      })
      .catch((err) => {
        setPairs(snapshot);
        setStorageWarning(
          err instanceof Error
            ? `삭제 실패: ${err.message} (변경 사항을 되돌렸습니다.)`
            : '삭제에 실패하여 되돌렸습니다.'
        );
      });
  };

  const handleUploadObjectPng = async (key: keyof PairObjects, file: File) => {
    if (!isAdmin) return;
    const url = await fileToOptimizedDataUrl(file, 1600, 0.84);
    handleUpdateObjects({ [key]: url });
  };

  if (!activePair) return null;

  return (
    <div className="relative w-full min-h-[calc(100vh-3.5rem)]">
      {/* Hidden SVG turbulence filter for genuine tactile paper grain texture */}
      <svg className="sr-only" aria-hidden="true" width="0" height="0">
        <defs>
          <filter id="analog-paper-noise" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.72"
              numOctaves="3"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>
      </svg>

      {/* Main Stages */}
      {stage === 'list' ? (
        <PairStageFolder
          pairs={pairs}
          activeIndex={safeIndex}
          slideDirection={slideDirection}
          editing={isAdmin && editing}
          canEdit={isAdmin}
          transitionPhase={transitionPhase}
          onChangeIndex={handleChangeIndex}
          onOpenFolder={handleOpenFolder}
          onToggleEditing={() => {
            if (isAdmin) setEditing((v) => !v);
          }}
          onAddPair={handleAddPair}
          onDeletePair={handleDeletePair}
          onUpdatePair={handleUpdatePair}
          onUpdateObjects={handleUpdateObjects}
          onOpenObjectsDrawer={() => {
            if (!isAdmin) return;
            setThemeOpen(false);
            setObjectsOpen((v) => !v);
          }}
          onOpenThemePopover={() => {
            if (!isAdmin) return;
            setObjectsOpen(false);
            setThemeOpen((v) => !v);
          }}
        />
      ) : (
        <Suspense
          fallback={
            <div
              style={{ backgroundColor: activePair.theme.deskBg }}
              className="w-full min-h-[calc(100vh-3.5rem)] flex items-center justify-center p-8"
            >
              <div className="w-full max-w-[1180px] h-[72vh] rounded-sm skeleton-shimmer-dark" />
            </div>
          }
        >
          <PairDetailSheet
            pair={activePair}
            editing={isAdmin && editing}
            canEdit={isAdmin}
            onToggleEditing={() => {
              if (isAdmin) setEditing((v) => !v);
            }}
            onClose={() => {
              setThemeOpen(false);
              setObjectsOpen(false);
              setStage('list');
            }}
            onOpenThemePopover={() => {
              if (!isAdmin) return;
              setObjectsOpen(false);
              setThemeOpen((v) => !v);
            }}
            onUpdatePair={handleUpdatePair}
            onUpdateCharacter={handleUpdateCharacter}
          />
        </Suspense>
      )}

      {/* Stage 2 Transition: Distressed Red Ink Stamp Slam Overlay */}
      <PairStampOverlay
        visible={transitionPhase === 'stamping' || transitionPhase === 'zooming'}
        stampText={activePair.stampText}
        stampColor={activePair.theme.stampColor}
        stampImage={activePair.objects.stampImage}
        dateLabel={activePair.dateLabel}
      />

      {/* ===== Theme & Stamp Color Customizer Popover (Admin only) ===== */}
      {isAdmin && themeOpen && (
        <div
          role="dialog"
          aria-label="페어 테마 색상 설정"
          className="fixed top-20 right-5 sm:right-10 z-[60] w-[300px] sm:w-[330px] bg-[#F5F0E6] text-[#26201A] border border-[#2C241E]/25 pair-detail-sheet-shadow p-4 space-y-4"
        >
          <div className="flex items-center justify-between pb-2 border-b border-[#2C241E]/15">
            <div>
              <span className="block font-ibm-mono text-[9px] tracking-[0.2em] text-[#7A6A58] uppercase">
                {activePair.code} · THEME
              </span>
              <h3 className="font-playfair font-bold text-base">테마 및 도장 설정</h3>
            </div>
            <button
              type="button"
              onClick={() => setThemeOpen(false)}
              className="p-1 text-[#5A4E42] hover:text-[#1D1712] cursor-pointer"
              aria-label="닫기"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Preset Swatches */}
          <div className="space-y-1.5">
            <span className="block font-ibm-mono text-[9.5px] tracking-[0.14em] text-[#6A5A4A] uppercase">
              프리셋 테마
            </span>
            <div className="grid grid-cols-1 gap-1.5">
              {(Object.entries(PAIR_THEME_PRESETS) as [
                Exclude<PairThemePresetKey, 'custom'>,
                (typeof PAIR_THEME_PRESETS)['espresso'],
              ][]).map(([key, preset]) => {
                const isAct = activePair.theme.preset === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleUpdateTheme({ ...preset.colors })}
                    className={`flex items-center justify-between px-2.5 py-1.5 text-[11.5px] border cursor-pointer transition-colors ${
                      isAct
                        ? 'border-[#26201A] bg-white font-semibold'
                        : 'border-[#26201A]/15 hover:border-[#26201A]/45 bg-transparent'
                    }`}
                  >
                    <span>{preset.label}</span>
                    <div className="flex items-center gap-1">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: preset.colors.deskBg }}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: preset.colors.folderColor }}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: preset.colors.accentColor }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Color Pickers */}
          <div className="space-y-2 pt-2 border-t border-dashed border-[#2C241E]/20">
            <span className="block font-ibm-mono text-[9.5px] tracking-[0.14em] text-[#6A5A4A] uppercase">
              세부 색상 커스텀
            </span>
            <div className="grid grid-cols-2 gap-2.5 text-[11px]">
              {(
                [
                  ['deskBg', '책상 배경'],
                  ['folderColor', '서류철 색'],
                  ['folderTabColor', '인덱스 탭'],
                  ['accentColor', '포인트 색'],
                  ['stampColor', '도장 잉크'],
                  ['paperColor', '용지 색'],
                ] as [keyof Omit<PairThemeColors, 'preset'>, string][]
              ).map(([field, label]) => (
                <label key={field} className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="text-[#3C332B]">{label}</span>
                  <input
                    type="color"
                    value={activePair.theme[field]}
                    onChange={(e) =>
                      handleUpdateTheme({
                        ...activePair.theme,
                        preset: 'custom',
                        [field]: e.target.value,
                      })
                    }
                    className="w-7 h-5 cursor-pointer bg-transparent border border-[#2C241E]/20"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Stamp Text Inline Setting */}
          <div className="pt-2 border-t border-dashed border-[#2C241E]/20 space-y-1.5">
            <label className="block font-ibm-mono text-[9.5px] tracking-[0.14em] text-[#6A5A4A] uppercase">
              도장 문구
            </label>
            <input
              type="text"
              value={activePair.stampText}
              onChange={(e) => handleUpdatePair({ stampText: e.target.value })}
              placeholder="CONFIDENTIAL"
              className="w-full px-2.5 py-1.5 bg-white border border-[#2C241E]/25 font-ibm-mono text-[11px] uppercase tracking-[0.12em] focus:outline-none focus:border-[#9E2A2B]"
            />
          </div>
        </div>
      )}

      {/* ===== Decoration Objects PNG Replacement Drawer (Admin only) ===== */}
      {isAdmin && objectsOpen && (
        <div
          role="dialog"
          aria-label="데코레이션 오브젝트 PNG 교체"
          className="fixed top-20 right-5 sm:right-10 z-[60] w-[320px] sm:w-[360px] max-h-[calc(100vh-7rem)] overflow-y-auto bg-[#F5F0E6] text-[#26201A] border border-[#2C241E]/25 pair-detail-sheet-shadow p-4 space-y-3"
        >
          <div className="flex items-center justify-between pb-2 border-b border-[#2C241E]/15">
            <div>
              <span className="block font-ibm-mono text-[9px] tracking-[0.2em] text-[#7A6A58] uppercase">
                {activePair.code} · OBJECTS
              </span>
              <h3 className="font-playfair font-bold text-base">오브젝트 PNG 교체</h3>
            </div>
            <button
              type="button"
              onClick={() => setObjectsOpen(false)}
              className="p-1 text-[#5A4E42] hover:text-[#1D1712] cursor-pointer"
              aria-label="닫기"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-[11px] text-[#5B4F42] leading-relaxed">
            각 슬롯은 <code className="font-ibm-mono text-[10px]">pair.objects</code> 필드에
            분리되어 있어 준비하신 PNG로 언제든 교체할 수 있습니다.
          </p>

          <ul className="divide-y divide-dashed divide-[#2C241E]/18">
            {OBJECT_SLOT_LABELS.map(({ key, label, hint }) => {
              const hasVal = Boolean(activePair.objects[key]);
              return (
                <li key={key} className="py-2 flex items-center justify-between gap-2 text-[11.5px]">
                  <div className="min-w-0">
                    <span className="block font-medium text-[#241D18] truncate">{label}</span>
                    <span className="block font-ibm-mono text-[9px] text-[#7A6A58]">{hint}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <label className="inline-flex items-center gap-1 px-2 py-1 bg-[#26201A] text-[#F5F0E6] hover:bg-[#9E2A2B] text-[10px] font-medium cursor-pointer transition-colors">
                      <Upload className="w-2.5 h-2.5" />
                      <span>{hasVal ? '교체' : '업로드'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (file) handleUploadObjectPng(key, file).catch(() => {});
                        }}
                      />
                    </label>
                    {hasVal && (
                      <button
                        type="button"
                        onClick={() => handleUpdateObjects({ [key]: null })}
                        title="기본 디자인으로 초기화"
                        className="p-1 border border-[#2C241E]/25 text-[#5A4E42] hover:text-[#9E2A2B] hover:border-[#9E2A2B] cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Subtle auto-saved confirmation pill (Admin only) */}
      {isAdmin && savedToast && (
        <div
          aria-live="polite"
          className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[70] inline-flex items-center gap-1.5 px-3 py-1 bg-[#1D1714]/92 text-[#F3EDE3] font-ibm-mono text-[10px] tracking-[0.1em] shadow-lg"
        >
          <Check className="w-3 h-3 text-[#C59A6B]" />
          <span>자동 저장됨</span>
        </div>
      )}

      {/* Storage / save error alert */}
      {storageWarning && (
        <div
          role="alert"
          className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] left-[max(1rem,env(safe-area-inset-left))] sm:left-auto z-[90] sm:max-w-sm bg-[#3A1416] border border-[#F87171] text-[#FEE2E2] px-3.5 py-2.5 text-xs flex items-start gap-2 shadow-xl"
        >
          <AlertCircle className="w-4 h-4 text-[#FCA5A5] shrink-0 mt-0.5" />
          <span className="flex-1 leading-relaxed">{storageWarning}</span>
          <button
            type="button"
            onClick={() => setStorageWarning(null)}
            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 -mr-2 -my-2 sm:m-0 flex items-center justify-center cursor-pointer opacity-75 hover:opacity-100"
            aria-label="알림 닫기"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
