import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Lock, LockOpen, X } from 'lucide-react';
import { AppView, ArchiveState, LogSortMode, SeriesVolume } from './types';
import { INITIAL_ARCHIVE_STATE } from './modules/seedData';
import {
  generateId,
  loadArchiveStateFromIDB,
  saveArchiveStateToIDB,
} from './modules/storage';
import { CatLoader } from './components/CatLoader';
import { WaterRipple } from './components/WaterRipple';
import { SearchBar } from './components/SearchBar';
import { BinderDiary } from './components/BinderDiary';
import { SeriesDetailSheet } from './components/SeriesDetailSheet';
import { BlueprintPairArchive } from './components/BlueprintPairArchive';
import { PairArchiveWorkspace } from './components/pairArchive/PairArchiveWorkspace';
import { BackupDrawer } from './components/BackupDrawer';
import { AdminPage } from './components/AdminPage';
import { useAuth } from './firebase/authContext';
import {
  deleteSeriesFromFirestore,
  fetchAllSeriesFromFirestore,
  fetchSiteMetaFromFirestore,
  saveSeriesToFirestore,
  saveSiteMetaToFirestore,
} from './firebase/archiveRepo';

function checkIsAdminRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const pathname = window.location.pathname.replace(/\/+$/, '');
  const hash = window.location.hash.replace(/\/+$/, '');
  const params = new URLSearchParams(window.location.search);
  return (
    pathname === '/admin' ||
    pathname.endsWith('/admin') ||
    hash === '#/admin' ||
    hash === '#admin' ||
    params.get('admin') === '1'
  );
}

const SPINE_PALETTE = [
  { bg: '#0B1222', ink: '#DCE7F7' },
  { bg: '#0F1C36', ink: '#DCE7F7' },
  { bg: '#132C6B', ink: '#EDF3FF' },
  { bg: '#09101E', ink: '#C9DBF5' },
  { bg: '#16284F', ink: '#E6F0FF' },
  { bg: '#0C162B', ink: '#DCE7F7' },
];

export default function App() {
  const { authReady, isAdmin } = useAuth();
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => checkIsAdminRoute());
  const [state, setState] = useState<ArchiveState>(INITIAL_ARCHIVE_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [showIntro, setShowIntro] = useState(() => !checkIsAdminRoute());
  const [introExiting, setIntroExiting] = useState(false);
  const [viewSwitching, setViewSwitching] = useState(false);
  const [detailState, setDetailState] = useState<{
    seriesIndex: number;
    logId?: string;
    origin?: { x: number; y: number };
  } | null>(null);
  const [backupOpen, setBackupOpen] = useState(false);
  const metaSaveTimerRef = useRef<number | null>(null);
  const seriesSaveTimersRef = useRef<Map<string, number>>(new Map());

  // Listen for browser navigation between archive and /admin
  useEffect(() => {
    const syncRoute = () => setIsAdminRoute(checkIsAdminRoute());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  // Close backup drawer if admin signs out
  useEffect(() => {
    if (!isAdmin && backupOpen) {
      setBackupOpen(false);
    }
  }, [isAdmin, backupOpen]);

  // Brief unified CatLoader intro splash on first load (click to skip)
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setShowIntro(false);
      return;
    }
    const exitT = window.setTimeout(() => setIntroExiting(true), 1250);
    const doneT = window.setTimeout(() => setShowIntro(false), 1680);
    return () => {
      window.clearTimeout(exitT);
      window.clearTimeout(doneT);
    };
  }, []);

  const dismissIntro = () => {
    if (introExiting) return;
    setIntroExiting(true);
    window.setTimeout(() => setShowIntro(false), 380);
  };

  // Hydrate archive state from Firestore (public read); admin falls back to local IndexedDB if server is empty
  useEffect(() => {
    if (!authReady || isAdminRoute) return;
    let alive = true;
    (async () => {
      const [remoteMeta, remoteSeries] = await Promise.all([
        fetchSiteMetaFromFirestore(),
        fetchAllSeriesFromFirestore(),
      ]);
      if (!alive) return;

      if (remoteMeta || (remoteSeries && remoteSeries.length > 0)) {
        setState((prev) => ({
          ...prev,
          meta: {
            ...INITIAL_ARCHIVE_STATE.meta,
            ...(remoteMeta ?? {}),
            activeView: prev.meta.activeView,
            activeSeriesIndex: prev.meta.activeSeriesIndex,
          },
          series: remoteSeries && remoteSeries.length > 0 ? remoteSeries : INITIAL_ARCHIVE_STATE.series,
        }));
        setHydrated(true);
        return;
      }

      if (isAdmin) {
        const { state: loaded, error } = await loadArchiveStateFromIDB(INITIAL_ARCHIVE_STATE);
        if (!alive) return;
        setState(loaded);
        if (error) setStorageError(error);
      } else {
        setState(INITIAL_ARCHIVE_STATE);
      }
      setHydrated(true);
    })();

    return () => {
      alive = false;
    };
  }, [authReady, isAdmin, isAdminRoute]);

  // Persist structured archive state to IndexedDB for admin only
  useEffect(() => {
    if (!hydrated || !isAdmin || isAdminRoute) return;
    saveArchiveStateToIDB(state).catch((err) => {
      setStorageError(
        err instanceof Error
          ? `저장 실패 (IndexedDB): ${err.message}`
          : 'IndexedDB에 데이터를 저장하지 못했습니다.'
      );
    });
  }, [state, hydrated, isAdmin, isAdminRoute]);

  const scheduleMetaWrite = (nextMeta: ArchiveState['meta']) => {
    if (!isAdmin) return;
    if (metaSaveTimerRef.current) {
      window.clearTimeout(metaSaveTimerRef.current);
    }
    metaSaveTimerRef.current = window.setTimeout(() => {
      saveSiteMetaToFirestore(nextMeta).catch((err) => {
        setStorageError(err instanceof Error ? err.message : '서버 메타 저장에 실패했습니다.');
      });
    }, 900);
  };

  const scheduleSeriesWrite = (nextSeries: SeriesVolume, order: number) => {
    if (!isAdmin) return;
    const prevTimer = seriesSaveTimersRef.current.get(nextSeries.id);
    if (prevTimer) {
      window.clearTimeout(prevTimer);
    }
    const timer = window.setTimeout(() => {
      seriesSaveTimersRef.current.delete(nextSeries.id);
      saveSeriesToFirestore(nextSeries, order).catch((err) => {
        setStorageError(err instanceof Error ? err.message : '서버 로그 저장에 실패했습니다.');
      });
    }, 1000);
    seriesSaveTimersRef.current.set(nextSeries.id, timer);
  };

  useEffect(() => {
    return () => {
      if (metaSaveTimerRef.current) window.clearTimeout(metaSaveTimerRef.current);
      seriesSaveTimersRef.current.forEach((t) => window.clearTimeout(t));
      seriesSaveTimersRef.current.clear();
    };
  }, []);

  const activeView = state.meta.activeView;
  const isHome = activeView === 'home';
  const isPair = activeView === 'profiles';
  const isBinder = activeView === 'shelf';
  const activeSeriesIndex = state.meta.activeSeriesIndex;

  const setView = (view: AppView) => {
    if (view === state.meta.activeView) return;
    setDetailState(null);
    setViewSwitching(true);
    window.setTimeout(() => {
      setState((prev) => ({
        ...prev,
        meta: { ...prev.meta, activeView: view },
      }));
      setViewSwitching(false);
    }, 320);
  };

  const setActiveSeriesIndex = (index: number) => {
    setState((prev) => ({
      ...prev,
      meta: { ...prev.meta, activeSeriesIndex: index },
    }));
  };

  const handleOpenSeries = (
    index: number,
    origin?: { x: number; y: number },
    logId?: string
  ) => {
    setActiveSeriesIndex(index);
    setDetailState({
      seriesIndex: index,
      logId,
      origin: origin ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 },
    });
  };

  const handleUpdateSeries = (next: SeriesVolume) => {
    if (!isAdmin) return;
    setState((prev) => {
      const idx = prev.series.findIndex((s) => s.id === next.id);
      const nextList = prev.series.map((s) => (s.id === next.id ? next : s));
      scheduleSeriesWrite(next, idx >= 0 ? idx : 0);
      return {
        ...prev,
        series: nextList,
      };
    });
  };

  const handleAddSeries = () => {
    if (!isAdmin) return;
    const nextNum = String(state.series.length + 1).padStart(2, '0');
    const swatch = SPINE_PALETTE[state.series.length % SPINE_PALETTE.length];
    const now = new Date().toISOString();
    const created: SeriesVolume = {
      id: generateId('ser'),
      code: `VOL. ${nextNum}`,
      title: `[작품 제목 ${nextNum}]`,
      subtitle: '[영문 부제]',
      author: '[작가명]',
      year: String(new Date().getFullYear()),
      spineColor: swatch.bg,
      spineInk: swatch.ink,
      accentColor: '#3B72FF',
      characters: [],
      pairings: [],
      tags: ['[태그]'],
      synopsis: '[작품 소개]를 이곳에 입력하세요.',
      cover: { alt: `[작품 제목 ${nextNum}] 표지`, crop: { zoom: 1, panX: 0, panY: 0 } },
      updatedAt: now,
      logs: [
        {
          id: generateId('log'),
          volume: state.series.length + 1,
          date: now.slice(0, 10),
          chapterCode: 'CH. 01',
          title: '[로그 제목]',
          summary: '[한 줄 요약]',
          tags: [],
          images: [],
          content: '<p>편집 모드를 열어 본문을 작성하거나 HTML, 이미지를 붙여넣으세요.</p>',
          html: '<p>편집 모드를 열어 본문을 작성하거나 HTML, 이미지를 붙여넣으세요.</p>',
          wordCount: 30,
          updatedAt: now,
        },
      ],
    };

    const nextIdx = state.series.length;
    setState((prev) => ({
      ...prev,
      meta: { ...prev.meta, activeSeriesIndex: nextIdx },
      series: [...prev.series, created],
    }));
    scheduleSeriesWrite(created, nextIdx);
    setDetailState({
      seriesIndex: nextIdx,
      logId: created.logs[0].id,
      origin: { x: window.innerWidth / 2, y: window.innerHeight / 2 },
    });
  };

  const handleDeleteSeries = (id: string) => {
    if (!isAdmin) return;
    setDetailState(null);
    const pendingTimer = seriesSaveTimersRef.current.get(id);
    if (pendingTimer) {
      window.clearTimeout(pendingTimer);
      seriesSaveTimersRef.current.delete(id);
    }
    deleteSeriesFromFirestore(id).catch((err) => {
      setStorageError(err instanceof Error ? err.message : '서버 작품 삭제에 실패했습니다.');
    });
    setState((prev) => {
      const remaining = prev.series.filter((s) => s.id !== id);
      return {
        ...prev,
        series: remaining,
        meta: {
          ...prev.meta,
          activeSeriesIndex: Math.max(0, Math.min(prev.meta.activeSeriesIndex, remaining.length - 1)),
        },
      };
    });
  };

  const goToAdmin = () => {
    try {
      window.history.pushState({}, '', '/admin');
    } catch {
      window.location.hash = '#/admin';
    }
    setDetailState(null);
    setIsAdminRoute(true);
    setShowIntro(false);
  };

  const goBackToArchive = () => {
    const cleanHash = window.location.hash.replace(/\/+$/, '');
    if (cleanHash === '#/admin' || cleanHash === '#admin') {
      window.location.hash = '';
    }
    const cleanPath = window.location.pathname.replace(/\/+$/, '');
    if (cleanPath === '/admin' || cleanPath.endsWith('/admin')) {
      try {
        window.history.pushState({}, '', '/');
      } catch {
        // ignore history error in restricted iframe contexts
      }
    } else if (window.location.search.includes('admin=1')) {
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('admin');
        window.history.pushState({}, '', url.pathname + url.search + url.hash);
      } catch {
        // ignore
      }
    }
    setIsAdminRoute(false);
    setShowIntro(false);
  };

  if (isAdminRoute) {
    return <AdminPage onBackToArchive={goBackToArchive} />;
  }

  const openedSeries =
    detailState !== null ? state.series[detailState.seriesIndex] : undefined;

  return (
    <div
      className={`min-h-screen relative flex flex-col ${
        isHome
          ? 'bg-[#F7F6F2] text-[#1E3A8A]'
          : isPair
            ? 'bg-[#1D1512] text-[#F3EDE3]'
            : 'archive-rack-bg text-[#F5F5F2]'
      }`}
    >
      {/* Hidden SVG filter definitions for Paper Grain & Ink-Blot Mask Reveal */}
      <svg className="sr-only" aria-hidden="true" width="0" height="0">
        <defs>
          <filter id="ink-blot-filter" x="-25%" y="-25%" width="150%" height="150%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.018"
              numOctaves="3"
              seed="7"
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="62"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
          <filter id="global-paper-noise" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.65"
              numOctaves="3"
              seed="11"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>
      </svg>

      {/* Global calm pointer water-ripple feedback */}
      <WaterRipple tone={isHome ? 'light' : 'dark'} />

      {/* Unified Global Running Blue Cat Loader (Initial Entry + Tab Transitions) */}
      {showIntro && (
        <CatLoader
          variant="fullscreen"
          label="loading..."
          exiting={introExiting}
          onClick={dismissIntro}
        />
      )}
      {viewSwitching && <CatLoader variant="overlay" label="loading..." />}

      {/* Top Editorial Navigation Bar tailored per view: Paper (MAIN) / Dark Desk (PAIR) / Obsidian (LOG) */}
      <header
        className={`z-30 px-5 sm:px-8 lg:px-14 h-12 sm:h-14 flex items-center justify-between gap-4 sm:gap-6 ${
          isHome
            ? 'relative bg-[#F7F6F2]/94 border-b border-[#1E3A8A]/14'
            : isPair
              ? 'relative bg-[#17110E]/92 border-b border-[#F3EDE3]/10'
              : 'relative bg-[#0B0B0D] border-b border-[#F5F5F2]/14'
        }`}
      >
        <div className="flex items-center gap-5 sm:gap-8 min-w-0">
          <button
            type="button"
            onClick={() => setView('home')}
            className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              isHome
                ? 'font-playfair italic font-semibold text-[21px] sm:text-[23px] tracking-[0.03em] text-[#1E3A8A] hover:text-[#1D4ED8]'
                : isPair
                  ? 'font-playfair italic font-semibold text-[20px] sm:text-[22px] tracking-[0.04em] text-[#F5EFE7] hover:text-[#D5B286]'
                  : 'font-editorial text-2xl font-medium tracking-tight text-[#F8F7F1] hover:text-white'
            }`}
          >
            {state.meta.siteTitle}
          </button>

          {(isHome || isPair) && (
            <nav
              aria-label="메인 메뉴"
              className="flex items-center gap-4 sm:gap-6 px-1 overflow-x-auto"
            >
              {(
                [
                  ['home', 'MAIN'],
                  ['profiles', 'PAIR ARCHIVE'],
                  ['shelf', 'LOG ARCHIVE'],
                ] as [AppView, string][]
              ).map(([view, label]) => {
                const isAct = activeView === view;
                return (
                  <button
                    key={view}
                    type="button"
                    onClick={() => setView(view)}
                    className={`relative py-0.5 font-ibm-mono text-[10px] sm:text-[10.5px] font-medium tracking-[0.16em] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      isHome
                        ? isAct
                          ? 'text-[#1E3A8A] border-b border-[#1D4ED8]'
                          : 'text-[#1E3A8A]/55 hover:text-[#1E3A8A]'
                        : isAct
                          ? 'text-[#F5EFE7] border-b border-[#C59A6B]'
                          : 'text-[#F3EDE3]/60 hover:text-[#F5EFE7]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-4 sm:gap-6 shrink-0">
          {isBinder && (
            <nav aria-label="메인 메뉴" className="flex items-center gap-4 sm:gap-7 overflow-x-auto">
              {(
                [
                  ['home', 'MAIN'],
                  ['profiles', 'PAIR ARCHIVE'],
                  ['shelf', 'LOG ARCHIVE'],
                ] as [AppView, string][]
              ).map(([view, label]) => {
                const isAct = activeView === view;
                return (
                  <button
                    key={view}
                    type="button"
                    onClick={() => setView(view)}
                    className={`relative py-1 text-[11px] sm:text-xs font-bold tracking-[0.06em] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      isAct
                        ? 'text-white'
                        : 'text-[#F8F7F1]/75 hover:text-white'
                    }`}
                  >
                    {label}
                    {isAct && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 right-0 -bottom-0.5 h-[2px] bg-[#F8F7F1]"
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Unobtrusive admin login / console trigger */}
          <button
            type="button"
            onClick={goToAdmin}
            title={isAdmin ? '관리자 콘솔 (/admin)' : '관리자 로그인 (/admin)'}
            aria-label={isAdmin ? '관리자 콘솔 열기' : '관리자 로그인'}
            className={`inline-flex items-center gap-1 p-1.5 cursor-pointer transition-opacity ${
              isAdmin ? 'opacity-75 hover:opacity-100' : 'opacity-30 hover:opacity-90'
            } ${
              isHome
                ? 'text-[#1E3A8A]'
                : isPair
                  ? 'text-[#F3EDE3]'
                  : 'text-[#F8F7F1]'
            }`}
          >
            {isAdmin ? (
              <>
                <LockOpen className="w-3.5 h-3.5" />
                <span className="hidden sm:inline font-ibm-mono text-[9.5px] tracking-[0.14em] uppercase">
                  ADMIN
                </span>
              </>
            ) : (
              <Lock className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content: 3 Distinct Views (MAIN / PAIR ARCHIVE / LOG ARCHIVE) */}
      <div className="relative z-10 flex-1">
        {activeView === 'home' && <BlueprintPairArchive />}

        {activeView === 'profiles' && <PairArchiveWorkspace />}

        {activeView === 'shelf' && (
          <div className="flex flex-col lg:h-[calc(100vh-3.5rem)]">
            {/* Compact Utility Row above Vertical File Rack: Instant Search */}
            <div className="w-full px-4 sm:px-8 py-2.5 bg-[#0B0B0D] border-b border-[#F5F5F2]/10 flex items-center justify-between gap-4 shrink-0">
              <span className="hidden sm:inline font-mono text-[10px] tracking-[0.22em] text-[#4680FF] uppercase">
                DEEP-SEA FILING RACK · {state.series.length} FILES
              </span>
              <div className="ml-auto w-full sm:w-auto">
                <SearchBar
                  variant="dark"
                  series={state.series}
                  onJumpSeries={(idx) => setActiveSeriesIndex(idx)}
                  onOpenSeries={(idx, logId) =>
                    handleOpenSeries(idx, { x: window.innerWidth / 2, y: window.innerHeight / 2 }, logId)
                  }
                />
              </div>
            </div>

            {/* Full-Height Vertical Overlapping File Folder Repository */}
            <BinderDiary
              series={state.series}
              activeIndex={activeSeriesIndex}
              onChangeActive={setActiveSeriesIndex}
              onOpenSeries={(idx, origin) => handleOpenSeries(idx, origin)}
              onUpdateSeries={handleUpdateSeries}
              onAddSeries={handleAddSeries}
              canEdit={isAdmin}
            />
          </div>
        )}
      </div>

      {/* Quiet borderless footer (hidden on full-viewport MAIN, PAIR ARCHIVE & desktop LOG ARCHIVE) */}
      <footer className={`relative z-10 px-4 sm:px-8 py-4 ${(isHome || isPair) ? 'mt-0 hidden' : 'mt-0 lg:hidden bg-[#0B0B0D] border-t border-[#F5F5F2]/14'}`}>
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] text-[#F8F7F1]/82">
          <span>Bianco Archive · 개인 팬덤 · 웹소설 로그 아카이브</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setView('home')}
              className="hover:underline cursor-pointer"
            >
              MAIN
            </button>
            <button
              type="button"
              onClick={() => setView('profiles')}
              className="hover:underline cursor-pointer"
            >
              PAIR ARCHIVE
            </button>
            <button
              type="button"
              onClick={() => setView('shelf')}
              className="hover:underline cursor-pointer"
            >
              LOG ARCHIVE
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setBackupOpen(true)}
                className="hover:underline cursor-pointer"
              >
                백업 · 복원
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Storage Error Notification Banner */}
      {storageError && (
        <div
          role="alert"
          className="fixed bottom-4 right-4 z-[100] max-w-md bg-[#2A1014] border border-[#F87171] text-[#FEE2E2] px-4 py-3 text-xs flex items-start gap-2.5 shadow-lg"
        >
          <AlertCircle className="w-4 h-4 text-[#FCA5A5] shrink-0 mt-0.5" />
          <span className="flex-1 leading-relaxed">{storageError}</span>
          <button
            type="button"
            onClick={() => setStorageError(null)}
            className="cursor-pointer text-[#FEE2E2]/80 hover:text-white"
            aria-label="오류 알림 닫기"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Series Detail & Multi-Log Sheet with SVG ink-blot reveal */}
      {openedSeries && (
        <SeriesDetailSheet
          series={openedSeries}
          initialLogId={detailState?.logId}
          revealOrigin={detailState?.origin}
          logSortMode={state.meta.logSortMode ?? 'volume-date'}
          onChangeLogSortMode={(mode: LogSortMode) =>
            setState((prev) => {
              const nextMeta = { ...prev.meta, logSortMode: mode };
              if (isAdmin) scheduleMetaWrite(nextMeta);
              return { ...prev, meta: nextMeta };
            })
          }
          onNotifyError={(msg) => setStorageError(msg)}
          onClose={() => setDetailState(null)}
          onUpdateSeries={handleUpdateSeries}
          onDeleteSeries={handleDeleteSeries}
          canEdit={isAdmin}
        />
      )}

      {/* Wallpaper & Full Backup Drawer (admin only) */}
      {isAdmin && backupOpen && (
        <BackupDrawer
          state={state}
          onClose={() => setBackupOpen(false)}
          onUpdateWallpaper={(wallpaper) =>
            setState((prev) => {
              const nextMeta = { ...prev.meta, wallpaper };
              scheduleMetaWrite(nextMeta);
              return { ...prev, meta: nextMeta };
            })
          }
          onUpdateScrim={(wallpaperScrim) =>
            setState((prev) => {
              const nextMeta = { ...prev.meta, wallpaperScrim };
              scheduleMetaWrite(nextMeta);
              return { ...prev, meta: nextMeta };
            })
          }
          onRestoreState={(nextState) => {
            setState(nextState);
            setDetailState(null);
            scheduleMetaWrite(nextState.meta);
            nextState.series.forEach((s, idx) => scheduleSeriesWrite(s, idx));
          }}
          onResetDemo={() => {
            setState(INITIAL_ARCHIVE_STATE);
            setDetailState(null);
            scheduleMetaWrite(INITIAL_ARCHIVE_STATE.meta);
            INITIAL_ARCHIVE_STATE.series.forEach((s, idx) => scheduleSeriesWrite(s, idx));
          }}
        />
      )}
    </div>
  );
}
