import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { ObjectStudioDrawer } from './ObjectStudioDrawer';
import { LetterIntroModal } from './LetterIntroModal';
import { CatLoader } from './CatLoader';
import { StarJourneyGame } from '../minigame/StarJourneyGame';
import { useAuth } from '../firebase/authContext';
import {
  deleteBlueprintPairFromFirestore,
  fetchBlueprintPairsFromFirestore,
  saveBlueprintPairToFirestore,
} from '../firebase/archiveRepo';

export const BlueprintPairArchive: React.FC = () => {
  const { isAdmin } = useAuth();
  const [pairs, setPairs] = useState<BlueprintPairItem[]>(() => INITIAL_BLUEPRINT_PAIRS);
  const [remoteLoaded, setRemoteLoaded] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState<'next' | 'prev' | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);
  const [letterOpen, setLetterOpen] = useState(false);
  const [miniGameOpen, setMiniGameOpen] = useState(false);
  const [pairSwitching, setPairSwitching] = useState(false);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [toastSaved, setToastSaved] = useState<string | null>(null);

  const hydratedRef = useRef(false);
  const cloudSyncTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const slideTimerRef = useRef<number | null>(null);
  const dirtyPairIdsRef = useRef<Set<string>>(new Set());
  const pairsRef = useRef<BlueprintPairItem[]>(pairs);

  useEffect(() => {
    pairsRef.current = pairs;
  }, [pairs]);

  const safeIndex = Math.max(0, Math.min(activeIndex, Math.max(0, pairs.length - 1)));
  const activePair = pairs[safeIndex] ?? pairs[0];

  const showToast = useCallback((message: string) => {
    setToastSaved(message);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastSaved(null), 1900);
  }, []);

  // Force studio closed if user is not verified admin
  useEffect(() => {
    if (!isAdmin && studioOpen) {
      setStudioOpen(false);
      setSelectedObjectId(null);
    }
  }, [isAdmin, studioOpen]);

  // Public load from Firestore (guests & admin see server truth; fallback to local only for admin if empty)
  useEffect(() => {
    let alive = true;
    fetchBlueprintPairsFromFirestore()
      .then((remote) => {
        if (!alive) return;
        if (remote && remote.length > 0) {
          setPairs([
            {
              ...remote[0],
              subtitle:
                !remote[0].subtitle || remote[0].subtitle === 'Midnight Still Life & Pearl Notes'
                  ? 'Crack Logs & Pair'
                  : remote[0].subtitle,
            },
          ]);
        } else if (isAdmin) {
          setPairs(loadBlueprintPairs());
        } else {
          setPairs(INITIAL_BLUEPRINT_PAIRS);
        }
        setRemoteLoaded(true);
      })
      .catch(() => {
        if (!alive) return;
        setPairs(isAdmin ? loadBlueprintPairs() : INITIAL_BLUEPRINT_PAIRS);
        setRemoteLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, [isAdmin]);

  // Auto-save ONLY modified pairs directly to Firestore for verified admin (never localStorage)
  useEffect(() => {
    if (!remoteLoaded) return;
    if (!hydratedRef.current) {
      hydratedRef.current = true;
      return;
    }
    if (!isAdmin) return;
    if (dirtyPairIdsRef.current.size === 0) return;

    if (cloudSyncTimerRef.current !== null) window.clearTimeout(cloudSyncTimerRef.current);
    cloudSyncTimerRef.current = window.setTimeout(() => {
      cloudSyncTimerRef.current = null;
      const pendingIds = Array.from(dirtyPairIdsRef.current);
      dirtyPairIdsRef.current.clear();
      if (pendingIds.length === 0) return;

      const currentPairs = pairsRef.current;
      const tasks = pendingIds
        .map((id) => {
          const idx = currentPairs.findIndex((p) => p.id === id);
          if (idx === -1) return null;
          return saveBlueprintPairToFirestore(currentPairs[idx], idx);
        })
        .filter((t): t is Promise<void> => t !== null);

      if (tasks.length === 0) return;

      Promise.all(tasks)
        .then(() => {
          setStorageError(null);
          showToast('서버에 저장됨');
        })
        .catch((err) => {
          setStorageError(
            err instanceof Error
              ? `서버 저장 실패: ${err.message}`
              : '서버 저장에 실패했습니다. 잠시 후 다시 시도해 주세요.'
          );
        });
    }, 700);
  }, [pairs, isAdmin, remoteLoaded, showToast]);

  // Clear pending timers on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (slideTimerRef.current !== null) window.clearTimeout(slideTimerRef.current);
      if (cloudSyncTimerRef.current !== null) window.clearTimeout(cloudSyncTimerRef.current);
    };
  }, []);

  const handleChangeIndex = useCallback(
    (nextIdx: number, dir: 'next' | 'prev') => {
      if (pairs.length <= 1) return;
      const wrapped = ((nextIdx % pairs.length) + pairs.length) % pairs.length;
      setPairSwitching(true);
      if (slideTimerRef.current !== null) window.clearTimeout(slideTimerRef.current);
      slideTimerRef.current = window.setTimeout(() => {
        setSlideDirection(dir);
        setActiveIndex(wrapped);
        setSelectedObjectId(null);
        setPairSwitching(false);
        slideTimerRef.current = window.setTimeout(() => setSlideDirection(null), 420);
      }, 280);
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
      const targetId = pairsRef.current[safeIndex]?.id;
      if (targetId) dirtyPairIdsRef.current.add(targetId);
      setPairs((prev) =>
        prev.map((item, idx) =>
          idx === safeIndex ? { ...item, ...patch, updatedAt: new Date().toISOString() } : item
        )
      );
    },
    [safeIndex]
  );

  const handleAddObjects = useCallback(
    (newObjects: StageObjectItem[]) => {
      const targetId = pairsRef.current[safeIndex]?.id;
      if (targetId) dirtyPairIdsRef.current.add(targetId);
      setPairs((prev) =>
        prev.map((item, idx) =>
          idx === safeIndex
            ? {
                ...item,
                objects: [...item.objects, ...newObjects],
                updatedAt: new Date().toISOString(),
              }
            : item
        )
      );
      showToast(`${newObjects.length}개 오브젝트 추가됨`);
    },
    [safeIndex, showToast]
  );

  const handleUpdateObject = useCallback(
    (id: string, patch: Partial<StageObjectItem>) => {
      const targetId = pairsRef.current[safeIndex]?.id;
      if (targetId) dirtyPairIdsRef.current.add(targetId);
      setPairs((prev) =>
        prev.map((item, idx) =>
          idx === safeIndex
            ? {
                ...item,
                objects: item.objects.map((o) => (o.id === id ? { ...o, ...patch } : o)),
                updatedAt: new Date().toISOString(),
              }
            : item
        )
      );
    },
    [safeIndex]
  );

  const handleMoveObject = useCallback(
    (id: string, x: number, y: number) => {
      handleUpdateObject(id, { x, y });
    },
    [handleUpdateObject]
  );

  const handleDeleteObject = useCallback(
    (id: string) => {
      const targetId = pairsRef.current[safeIndex]?.id;
      if (targetId) dirtyPairIdsRef.current.add(targetId);
      setPairs((prev) =>
        prev.map((item, idx) =>
          idx === safeIndex
            ? {
                ...item,
                objects: item.objects.filter((o) => o.id !== id),
                updatedAt: new Date().toISOString(),
              }
            : item
        )
      );
      if (selectedObjectId === id) setSelectedObjectId(null);
      showToast('오브젝트 삭제됨');
    },
    [safeIndex, selectedObjectId, showToast]
  );

  const handleAddPair = useCallback(() => {
    const num = String(pairs.length + 1).padStart(2, '0');
    const created: BlueprintPairItem = {
      id: generateBlueprintPairId(),
      code: `PAIR ${num}`,
      edition: `PLATE ${num} · ${new Date().getFullYear()}`,
      title: 'Bianco',
      subtitle: 'Untitled Blueprint Study',
      dateLabel: new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).toUpperCase(),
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
    dirtyPairIdsRef.current.add(created.id);
    setPairs((prev) => [...prev, created]);
    setActiveIndex(nextIdx);
    setSelectedObjectId(created.objects[0]?.id ?? null);
    showToast(`PAIR ${num} 생성됨`);
  }, [pairs.length, showToast]);

  const handleDeletePair = useCallback(
    (id: string) => {
      if (!isAdmin || pairs.length <= 1) return;
      dirtyPairIdsRef.current.delete(id);
      const nextPairs = pairs.filter((p) => p.id !== id);
      setPairs(nextPairs);
      setActiveIndex((prev) => Math.max(0, Math.min(prev, nextPairs.length - 1)));
      setSelectedObjectId(null);
      deleteBlueprintPairFromFirestore(id).catch((err) => {
        setStorageError(
          err instanceof Error
            ? `서버 삭제 실패: ${err.message}`
            : '서버에서 슬라이드를 삭제하지 못했습니다.'
        );
      });
      showToast('슬라이드 삭제됨');
    },
    [isAdmin, pairs, showToast]
  );

  const handleImportPairs = useCallback(
    (nextPairs: BlueprintPairItem[]) => {
      nextPairs.forEach((p) => dirtyPairIdsRef.current.add(p.id));
      setPairs(nextPairs);
      setActiveIndex(0);
      setSelectedObjectId(null);
      showToast('JSON 아카이브 불러옴');
    },
    [showToast]
  );

  const handleResetDefaults = useCallback(() => {
    INITIAL_BLUEPRINT_PAIRS.forEach((p) => dirtyPairIdsRef.current.add(p.id));
    setPairs(INITIAL_BLUEPRINT_PAIRS);
    setActiveIndex(0);
    setSelectedObjectId(null);
    showToast('기본 예제로 초기화됨');
  }, [showToast]);

  if (!activePair) return null;

  return (
    <div className="relative w-full min-h-[calc(100vh-3.5rem)] bg-[#F7F6F2] text-[#1E3A8A]">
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

      {/* Collapsible Object Studio Drawer (admin only, never rendered for guests) */}
      {isAdmin && (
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
      )}

      {/* Bianco Click -> Sliding Open Pastel-Blue Envelope & Cream Letter Intro Modal */}
      <LetterIntroModal
        open={letterOpen}
        onClose={() => setLetterOpen(false)}
        inkColor={activePair.inkColor}
        canEdit={isAdmin}
      />

      {/* Restored Original Mini-Game Window (STAR_JOURNEY.EXE) anchored above bottom-right trigger */}
      {miniGameOpen && (
        <div
          id="y2k-minigame-window"
          role="dialog"
          aria-label="미니게임 창"
          className="fixed inset-3 sm:inset-auto sm:bottom-16 sm:right-8 z-[140] sm:w-[376px] sm:h-[620px] sm:max-h-[calc(100vh-7.5rem)] flex flex-col bg-[#F6F2E8] text-[#2E4664] border-2 border-[#0E1015] shadow-[8px_8px_0_rgba(14,16,21,0.34)] overflow-hidden"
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
                className="w-4 h-4 flex items-center justify-center bg-white text-[#0E1015] border border-[#0E1015] hover:bg-[#DCEAF7] cursor-pointer"
              >
                <Minus className="w-2.5 h-2.5" />
              </button>
              <span
                aria-hidden="true"
                className="w-4 h-4 flex items-center justify-center bg-white text-[#0E1015] border border-[#0E1015] opacity-65"
              >
                <Square className="w-2 h-2" />
              </span>
              <button
                type="button"
                onClick={() => setMiniGameOpen(false)}
                aria-label="미니게임 창 닫기"
                className="w-4 h-4 flex items-center justify-center bg-white text-[#0E1015] border border-[#0E1015] hover:bg-[#0E1015] hover:text-white cursor-pointer transition-colors"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 flex">
            <StarJourneyGame />
          </div>
        </div>
      )}

      {/* Unified Running Blue Cat Loader during slide switches */}
      {pairSwitching && (
        <CatLoader variant="overlay" label="loading..." inkColor={activePair.inkColor} />
      )}

      {/* Subtle Save Toast */}
      {toastSaved && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[90] inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#1E3A8A] text-[#F7F6F2] font-ibm-mono text-[10.5px] tracking-[0.06em] shadow-md pointer-events-none"
        >
          <Check className="w-3.5 h-3.5" />
          <span>{toastSaved}</span>
        </div>
      )}

      {/* Storage / File Error Notification */}
      {storageError && (
        <div
          role="alert"
          className="fixed bottom-5 right-5 z-[95] max-w-sm bg-[#9E2A2B] text-[#F7F6F2] px-3.5 py-2.5 text-[11px] flex items-start gap-2 shadow-lg"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="flex-1 leading-snug">{storageError}</span>
          <button
            type="button"
            onClick={() => setStorageError(null)}
            aria-label="오류 닫기"
            className="opacity-80 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
