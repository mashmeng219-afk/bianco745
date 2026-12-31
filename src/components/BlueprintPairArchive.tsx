import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, Gamepad2, Minus, Square, X } from 'lucide-react';
import {
  ASSET_CANDLE_PHOTO,
  ASSET_WINE_SKETCH,
  BlueprintPairItem,
  INITIAL_BLUEPRINT_PAIRS,
  StageObjectItem,
  createBlankCharacter,
  generateBlueprintPairId,
  generateObjectId,
  loadBlueprintPairs,
} from '../data/pairs';
import { StageCanvas } from './StageCanvas';
import { CatLoader } from './CatLoader';
import { useAuth } from '../firebase/authContext';
import {
  deleteBlueprintPairFromFirestore,
  saveBlueprintPairToFirestore,
  subscribeBlueprintPairs,
} from '../firebase/archiveRepo';

const ObjectStudioDrawer = lazy(() =>
  import('./ObjectStudioDrawer').then((m) => ({ default: m.ObjectStudioDrawer }))
);
const LetterIntroModal = lazy(() =>
  import('./LetterIntroModal').then((m) => ({ default: m.LetterIntroModal }))
);
const StarJourneyGame = lazy(() =>
  import('../minigame/StarJourneyGame').then((m) => ({ default: m.StarJourneyGame }))
);

export const BlueprintPairArchive: React.FC = () => {
  const { isAdmin } = useAuth();
  const [pairs, setPairs] = useState<BlueprintPairItem[]>(() => INITIAL_BLUEPRINT_PAIRS);
  const [activeIndex, setActiveIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState<'next' | 'prev' | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);
  const [letterOpen, setLetterOpen] = useState(false);
  const [miniGameOpen, setMiniGameOpen] = useState(false);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [toastSaved, setToastSaved] = useState<string | null>(null);

  const isAdminRef = useRef(isAdmin);
  const pairsRef = useRef(pairs);
  const lastSavedByIdRef = useRef<Map<string, BlueprintPairItem>>(new Map());
  const dirtyIdsRef = useRef<Set<string>>(new Set());
  const cloudSyncTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const slideTimerRef = useRef<number | null>(null);

  useEffect(() => {
    isAdminRef.current = isAdmin;
  }, [isAdmin]);

  useEffect(() => {
    pairsRef.current = pairs;
  }, [pairs]);

  const safeIndex = Math.max(0, Math.min(activeIndex, Math.max(0, pairs.length - 1)));
  const activePair = pairs[safeIndex] ?? pairs[0];

  const showToast = useCallback((message: string) => {
    setToastSaved(message);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastSaved(null), 1600);
  }, []);

  // Force studio closed if user is not verified admin
  useEffect(() => {
    if (!isAdmin && studioOpen) {
      setStudioOpen(false);
      setSelectedObjectId(null);
    }
  }, [isAdmin, studioOpen]);

  // Single real-time subscription backed by Firestore local cache (zero duplicate reads on login)
  useEffect(() => {
    const unsubscribe = subscribeBlueprintPairs(
      (remote) => {
        if (dirtyIdsRef.current.size > 0) return;
        if (remote && remote.length > 0) {
          const normalized = [
            {
              ...remote[0],
              subtitle:
                !remote[0].subtitle || remote[0].subtitle === 'Midnight Still Life & Pearl Notes'
                  ? 'Crack Logs & Pair'
                  : remote[0].subtitle,
            },
          ];
          setPairs(normalized);
          const nextMap = new Map<string, BlueprintPairItem>();
          normalized.forEach((p) => nextMap.set(p.id, p));
          lastSavedByIdRef.current = nextMap;
        } else if (isAdminRef.current) {
          const local = loadBlueprintPairs();
          setPairs(local);
          const nextMap = new Map<string, BlueprintPairItem>();
          local.forEach((p) => nextMap.set(p.id, p));
          lastSavedByIdRef.current = nextMap;
        } else {
          setPairs(INITIAL_BLUEPRINT_PAIRS);
        }
      },
      () => {
        if (dirtyIdsRef.current.size > 0) return;
        if (isAdminRef.current) {
          setPairs(loadBlueprintPairs());
        }
      }
    );
    return () => unsubscribe();
  }, []);

  // Flush ONLY dirty items to Firestore with rollback on failure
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

      saveBlueprintPairToFirestore(target, idx)
        .then((saved) => {
          lastSavedByIdRef.current.set(id, saved);
          // Replace any newly uploaded data:image URL with compact fsmedia ref without extra save
          setPairs((prev) =>
            prev.map((item) => {
              if (item.id !== id) return item;
              if (item.updatedAt !== target.updatedAt) return item;
              return saved;
            })
          );
        })
        .catch((err) => {
          if (rollback) {
            setPairs((prev) => prev.map((item) => (item.id === id ? rollback : item)));
          }
          setStorageError(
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
      if (cloudSyncTimerRef.current !== null) window.clearTimeout(cloudSyncTimerRef.current);
      cloudSyncTimerRef.current = window.setTimeout(() => {
        cloudSyncTimerRef.current = null;
        flushDirtyPairs();
      }, 600);
    },
    [flushDirtyPairs]
  );

  // Clear pending timers on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (slideTimerRef.current !== null) window.clearTimeout(slideTimerRef.current);
      if (cloudSyncTimerRef.current !== null) window.clearTimeout(cloudSyncTimerRef.current);
    };
  }, []);

  // Instant slide transition (no artificial 280ms blocking delay)
  const handleChangeIndex = useCallback(
    (nextIdx: number, dir: 'next' | 'prev') => {
      if (pairs.length <= 1) return;
      const wrapped = ((nextIdx % pairs.length) + pairs.length) % pairs.length;
      if (slideTimerRef.current !== null) window.clearTimeout(slideTimerRef.current);
      setSlideDirection(dir);
      setActiveIndex(wrapped);
      setSelectedObjectId(null);
      slideTimerRef.current = window.setTimeout(() => setSlideDirection(null), 420);
    },
    [pairs.length]
  );

  // Global keyboard shortcuts (Arrow keys switch slides, Escape closes letter/studio)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if (e.key === 'Escape') {
        if (letterOpen) {
          setLetterOpen(false);
        } else if (miniGameOpen) {
          setMiniGameOpen(false);
        } else if (studioOpen) {
          setStudioOpen(false);
        }
        return;
      }

      if (isTyping || letterOpen || miniGameOpen || studioOpen) return;

      if (e.key === 'ArrowLeft') {
        handleChangeIndex(safeIndex - 1, 'prev');
      } else if (e.key === 'ArrowRight') {
        handleChangeIndex(safeIndex + 1, 'next');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [letterOpen, miniGameOpen, studioOpen, safeIndex, handleChangeIndex]);

  const handleUpdatePair = useCallback(
    (patch: Partial<BlueprintPairItem>) => {
      setPairs((prev) =>
        prev.map((item, idx) => {
          if (idx !== safeIndex) return item;
          markPairDirty(item.id);
          return { ...item, ...patch, updatedAt: new Date().toISOString() };
        })
      );
    },
    [safeIndex, markPairDirty]
  );

  const handleAddObjects = useCallback(
    (newObjects: StageObjectItem[]) => {
      setPairs((prev) =>
        prev.map((item, idx) => {
          if (idx !== safeIndex) return item;
          markPairDirty(item.id);
          return {
            ...item,
            objects: [...item.objects, ...newObjects],
            updatedAt: new Date().toISOString(),
          };
        })
      );
      showToast(`${newObjects.length}개 오브젝트 추가됨`);
    },
    [safeIndex, markPairDirty, showToast]
  );

  const handleUpdateObject = useCallback(
    (id: string, patch: Partial<StageObjectItem>) => {
      setPairs((prev) =>
        prev.map((item, idx) => {
          if (idx !== safeIndex) return item;
          markPairDirty(item.id);
          return {
            ...item,
            objects: item.objects.map((o) => (o.id === id ? { ...o, ...patch } : o)),
            updatedAt: new Date().toISOString(),
          };
        })
      );
    },
    [safeIndex, markPairDirty]
  );

  const handleMoveObject = useCallback(
    (id: string, x: number, y: number) => {
      handleUpdateObject(id, { x, y });
    },
    [handleUpdateObject]
  );

  const handleDeleteObject = useCallback(
    (id: string) => {
      setPairs((prev) =>
        prev.map((item, idx) => {
          if (idx !== safeIndex) return item;
          markPairDirty(item.id);
          return {
            ...item,
            objects: item.objects.filter((o) => o.id !== id),
            updatedAt: new Date().toISOString(),
          };
        })
      );
      if (selectedObjectId === id) setSelectedObjectId(null);
      showToast('오브젝트 삭제됨');
    },
    [safeIndex, selectedObjectId, markPairDirty, showToast]
  );

  const handleAddPair = useCallback(() => {
    const num = String(pairs.length + 1).padStart(2, '0');
    const created: BlueprintPairItem = {
      id: generateBlueprintPairId(),
      code: `PAIR ${num}`,
      edition: `PLATE ${num} · ${new Date().getFullYear()}`,
      title: 'Bianco',
      subtitle: 'Untitled Blueprint Study',
      dateLabel: new Date()
        .toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
        .toUpperCase(),
      inkColor: '#1E3A8A',
      stampColor: '#9E2A2B',
      stampText: 'ARCHIVE',
      objects: [
        {
          id: generateObjectId(),
          name: 'Wine & Grapes Sketch',
          src: ASSET_WINE_SKETCH,
          x: -12,
          y: 0,
          scale: 0.92,
          rotate: -3,
          zIndex: 8,
          renderMode: 'lineart',
          lineArtMode: 'ink',
          strength: 66,
          contrast: 1.32,
        },
        {
          id: generateObjectId(),
          name: 'Candle & Pearl Stand',
          src: ASSET_CANDLE_PHOTO,
          x: 16,
          y: 4,
          scale: 0.68,
          rotate: 4,
          zIndex: 10,
          renderMode: 'lineart',
          lineArtMode: 'sobel',
          strength: 68,
          contrast: 1.3,
        },
      ],
      characterA: createBlankCharacter({
        koreanName: '캐릭터 A',
        englishName: 'Character A',
      }),
      characterB: createBlankCharacter({
        koreanName: '캐릭터 B',
        englishName: 'Character B',
      }),
      updatedAt: new Date().toISOString(),
    };

    const nextIdx = pairs.length;
    setPairs((prev) => [...prev, created]);
    setActiveIndex(nextIdx);
    setSelectedObjectId(created.objects[0]?.id ?? null);
    markPairDirty(created.id);
    showToast(`PAIR ${num} 생성됨`);
  }, [pairs.length, markPairDirty, showToast]);

  const handleDeletePair = useCallback(
    (id: string) => {
      if (!isAdmin || pairs.length <= 1) return;
      const snapshot = pairs;
      const nextPairs = pairs.filter((p) => p.id !== id);
      dirtyIdsRef.current.delete(id);
      setPairs(nextPairs);
      setActiveIndex((prev) => Math.max(0, Math.min(prev, nextPairs.length - 1)));
      setSelectedObjectId(null);
      deleteBlueprintPairFromFirestore(id)
        .then(() => {
          lastSavedByIdRef.current.delete(id);
        })
        .catch((err) => {
          setPairs(snapshot);
          setStorageError(
            err instanceof Error
              ? `삭제 실패: ${err.message} (변경 사항을 되돌렸습니다.)`
              : '삭제에 실패하여 되돌렸습니다.'
          );
        });
      showToast('슬라이드 삭제됨');
    },
    [isAdmin, pairs, showToast]
  );

  const handleImportPairs = useCallback(
    (nextPairs: BlueprintPairItem[]) => {
      setPairs(nextPairs);
      setActiveIndex(0);
      setSelectedObjectId(null);
      nextPairs.forEach((p) => dirtyIdsRef.current.add(p.id));
      flushDirtyPairs();
      showToast('JSON 아카이브 불러옴');
    },
    [flushDirtyPairs, showToast]
  );

  const handleResetDefaults = useCallback(() => {
    setPairs(INITIAL_BLUEPRINT_PAIRS);
    setActiveIndex(0);
    setSelectedObjectId(null);
    INITIAL_BLUEPRINT_PAIRS.forEach((p) => dirtyIdsRef.current.add(p.id));
    flushDirtyPairs();
    showToast('기본 예제로 초기화됨');
  }, [flushDirtyPairs, showToast]);

  if (!activePair) return null;

  return (
    <div className="relative w-full min-h-[calc(100dvh-3.5rem)] bg-[#F7F6F2] text-[#1E3A8A] overflow-x-clip">
      <StageCanvas
        pairs={pairs}
        activeIndex={safeIndex}
        studioOpen={isAdmin && studioOpen}
        canEdit={isAdmin}
        miniGameOpen={miniGameOpen}
        selectedObjectId={isAdmin ? selectedObjectId : null}
        slideDirection={slideDirection}
        onChangeIndex={handleChangeIndex}
        onToggleStudio={() => {
          if (isAdmin) setStudioOpen((v) => !v);
        }}
        onToggleMiniGame={() => setMiniGameOpen((v) => !v)}
        onSelectObject={(id) => {
          if (isAdmin) setSelectedObjectId(id);
        }}
        onMoveObject={handleMoveObject}
        onOpenLetterIntro={() => setLetterOpen(true)}
      />

      {/* Lazy-loaded Object Studio Drawer (admin only, fetched only when opened) */}
      {isAdmin && studioOpen && (
        <Suspense
          fallback={
            <div className="fixed top-20 right-5 z-[60] w-[320px] h-64 bg-[#F7F6F2] border border-[#1E3A8A]/20 shadow-lg flex items-center justify-center">
              <CatLoader variant="inline" size="sm" label="loading..." inkColor={activePair.inkColor} />
            </div>
          }
        >
          <ObjectStudioDrawer
            open={studioOpen}
            pairs={pairs}
            pair={activePair}
            selectedObjectId={selectedObjectId}
            onClose={() => setStudioOpen(false)}
            onSelectObject={setSelectedObjectId}
            onUpdatePair={handleUpdatePair}
            onUpdateObject={handleUpdateObject}
            onAddObjects={handleAddObjects}
            onDeleteObject={handleDeleteObject}
            onAddPair={handleAddPair}
            onDeletePair={handleDeletePair}
            onImportPairs={handleImportPairs}
            onResetDefaults={handleResetDefaults}
            onNotifyError={(msg) => setStorageError(msg)}
          />
        </Suspense>
      )}

      {/* Lazy-loaded Bianco Letter Intro Modal (fetched only when opened) */}
      {letterOpen && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-[150] bg-[#0F1B33]/35 backdrop-blur-[4px] flex items-center justify-center">
              <CatLoader variant="inline" size="sm" label="loading..." inkColor="#F7F6F2" />
            </div>
          }
        >
          <LetterIntroModal
            open={letterOpen}
            onClose={() => setLetterOpen(false)}
            inkColor={activePair.inkColor}
            canEdit={isAdmin}
          />
        </Suspense>
      )}

      {/* Lazy-loaded Mini-Game Window (STAR_JOURNEY.EXE — fetched only when opened) */}
      {miniGameOpen && (
        <div
          id="y2k-minigame-window"
          role="dialog"
          aria-label="미니게임 창"
          className="fixed top-[max(0.75rem,env(safe-area-inset-top))] bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-[max(0.75rem,env(safe-area-inset-left))] right-[max(0.75rem,env(safe-area-inset-right))] sm:inset-auto sm:bottom-16 sm:right-8 z-[140] sm:w-[376px] sm:h-[620px] sm:max-h-[calc(100dvh-7.5rem)] flex flex-col bg-[#F6F2E8] text-[#2E4664] border-2 border-[#0E1015] shadow-[8px_8px_0_rgba(14,16,21,0.34)] overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#0A42B8] text-white border-b-2 border-[#0E1015] select-none shrink-0">
            <div className="flex items-center gap-1.5 font-pixel text-[10px] tracking-[0.04em] truncate">
              <Gamepad2 className="w-3 h-3 shrink-0" />
              <span>STAR_JOURNEY.EXE</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setMiniGameOpen(false)}
                aria-label="최소화"
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-4 sm:h-4 flex items-center justify-center bg-white text-[#0E1015] border border-[#0E1015] hover:bg-[#DCEAF7] cursor-pointer"
              >
                <Minus className="w-3 h-3 sm:w-2.5 sm:h-2.5" />
              </button>
              <span
                aria-hidden="true"
                className="hidden sm:flex w-4 h-4 items-center justify-center bg-white text-[#0E1015] border border-[#0E1015] opacity-65"
              >
                <Square className="w-2 h-2" />
              </span>
              <button
                type="button"
                onClick={() => setMiniGameOpen(false)}
                aria-label="미니게임 창 닫기"
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-4 sm:h-4 flex items-center justify-center bg-white text-[#0E1015] border border-[#0E1015] hover:bg-[#0E1015] hover:text-white cursor-pointer transition-colors"
              >
                <X className="w-3.5 h-3.5 sm:w-2.5 sm:h-2.5" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 flex">
            <Suspense
              fallback={
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-[#F6F2E8] p-6">
                  <CatLoader variant="inline" size="sm" label="loading game..." inkColor="#0A42B8" />
                </div>
              }
            >
              <StarJourneyGame />
            </Suspense>
          </div>
        </div>
      )}

      {/* Subtle Save Toast */}
      {toastSaved && (
        <div
          role="status"
          className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[90] inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#1E3A8A] text-[#F7F6F2] font-ibm-mono text-[10.5px] tracking-[0.06em] shadow-md pointer-events-none"
        >
          <Check className="w-3.5 h-3.5" />
          <span>{toastSaved}</span>
        </div>
      )}

      {/* Storage / File Error Notification */}
      {storageError && (
        <div
          role="alert"
          className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] left-[max(1rem,env(safe-area-inset-left))] sm:left-auto z-[95] sm:max-w-sm bg-[#9E2A2B] text-[#F7F6F2] px-3.5 py-2.5 text-[11px] flex items-start gap-2 shadow-lg"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="flex-1 leading-snug">{storageError}</span>
          <button
            type="button"
            onClick={() => setStorageError(null)}
            aria-label="오류 닫기"
            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 -mr-2 -my-2 sm:m-0 flex items-center justify-center opacity-80 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
