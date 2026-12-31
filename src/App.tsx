import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { AlertCircle, Lock, LockOpen, X } from 'lucide-react';
import { AppView, ArchiveState, LogSortMode, SeriesVolume } from './types';
import { INITIAL_ARCHIVE_STATE } from './modules/seedData';
import { generateId, loadArchiveStateFromIDB } from './modules/storage';
import { WaterRipple } from './components/WaterRipple';
import { BlueprintPairArchive } from './components/BlueprintPairArchive';
import { CatLoader } from './components/CatLoader';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { PWAUpdater } from './components/PWAUpdater';
import { useAuth } from './firebase/authContext';
import {
  deleteSeriesFromFirestore,
  saveSeriesToFirestore,
  saveSiteMetaToFirestore,
  subscribeSeriesHeaders,
  subscribeSiteMeta,
} from './firebase/archiveRepo';

// Route/tab-level code splitting: loaded only when the user opens that page/sheet
const SearchBar = lazy(() =>
  import('./components/SearchBar').then((m) => ({ default: m.SearchBar }))
);
const BinderDiary = lazy(() =>
  import('./components/BinderDiary').then((m) => ({ default: m.BinderDiary }))
);
const PairArchiveWorkspace = lazy(() =>
  import('./components/pairArchive/PairArchiveWorkspace').then((m) => ({
    default: m.PairArchiveWorkspace,
  }))
);
const SeriesDetailSheet = lazy(() =>
  import('./components/SeriesDetailSheet').then((m) => ({ default: m.SeriesDetailSheet }))
);
const BackupDrawer = lazy(() =>
  import('./components/BackupDrawer').then((m) => ({ default: m.BackupDrawer }))
);
const AdminPage = lazy(() =>
  import('./components/AdminPage').then((m) => ({ default: m.AdminPage }))
);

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

const PairArchiveSkeleton = () => (
  <div className="w-full min-h-[calc(100vh-3.5rem)] bg-[#1D1512] flex items-center justify-center p-8">
    <div className="w-full max-w-[960px] h-[520px] rounded-md skeleton-shimmer-dark border border-[#F3EDE3]/10" />
  </div>
);

const ShelfSkeleton = () => (
  <div className="w-full min-h-[calc(100vh-7.5rem)] archive-rack-bg flex items-center gap-8 px-12 overflow-hidden">
    {[0, 1, 2, 3].map((i) => (
      <div
        key={i}
        className="w-[192px] aspect-[1/1.45] shrink-0 rounded-sm skeleton-shimmer-dark border border-[#F5F5F2]/10"
      />
    ))}
  </div>
);

export default function App() {
  const { isAdmin } = useAuth();
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => checkIsAdminRoute());
  const [state, setState] = useState<ArchiveState>(INITIAL_ARCHIVE_STATE);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [detailState, setDetailState] = useState<{
    seriesIndex: number;
    logId?: string;
    origin?: { x: number; y: number };
  } | null>(null);
  const [backupOpen, setBackupOpen] = useState(false);

  const isAdminRef = useRef(isAdmin);
  const lastSavedMetaRef = useRef<ArchiveState['meta']>(INITIAL_ARCHIVE_STATE.meta);
  const lastSavedSeriesMapRef = useRef<Map<string, SeriesVolume>>(new Map());
  const metaSaveTimerRef = useRef<number | null>(null);
  const seriesSaveTimersRef = useRef<Map<string, number>>(new Map());
  const dirtySeriesRef = useRef<Set<string>>(new Set());
  const dirtyMetaRef = useRef(false);

  useEffect(() => {
    isAdminRef.current = isAdmin;
  }, [isAdmin]);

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

  // Single real-time Firestore subscription (site/meta + series headers) backed by persistent local cache.
  // Independent of isAdmin so login state changes NEVER trigger duplicate reads!
  useEffect(() => {
    if (isAdminRoute) return;

    const unsubMeta = subscribeSiteMeta((remoteMeta) => {
      if (dirtyMetaRef.current || !remoteMeta) return;
      setState((prev) => {
        const nextMeta: ArchiveState['meta'] = {
          ...INITIAL_ARCHIVE_STATE.meta,
          ...remoteMeta,
          activeView: prev.meta.activeView,
          activeSeriesIndex: prev.meta.activeSeriesIndex,
        };
        lastSavedMetaRef.current = nextMeta;
        return { ...prev, meta: nextMeta };
      });
    });

    const unsubSeries = subscribeSeriesHeaders((remoteSeries) => {
      if (dirtySeriesRef.current.size > 0) return;
      if (remoteSeries && remoteSeries.length > 0) {
        const nextMap = new Map<string, SeriesVolume>();
        remoteSeries.forEach((s) => nextMap.set(s.id, s));
        lastSavedSeriesMapRef.current = nextMap;
        setState((prev) => ({
          ...prev,
          series: remoteSeries,
        }));
      } else if (isAdminRef.current) {
        loadArchiveStateFromIDB(INITIAL_ARCHIVE_STATE).then(({ state: loaded, error }) => {
          if (dirtySeriesRef.current.size > 0) return;
          setState((prev) => ({
            ...prev,
            series: loaded.series,
          }));
          if (error) setStorageError(error);
        });
      }
    });

    return () => {
      unsubMeta();
      unsubSeries();
    };
  }, [isAdminRoute]);

  const scheduleMetaWrite = (nextMeta: ArchiveState['meta']) => {
    if (!isAdminRef.current) return;
    dirtyMetaRef.current = true;
    const rollbackMeta = lastSavedMetaRef.current;
    if (metaSaveTimerRef.current) {
      window.clearTimeout(metaSaveTimerRef.current);
    }
    metaSaveTimerRef.current = window.setTimeout(() => {
      metaSaveTimerRef.current = null;
      saveSiteMetaToFirestore(nextMeta)
        .then(() => {
          lastSavedMetaRef.current = nextMeta;
          dirtyMetaRef.current = false;
        })
        .catch((err) => {
          dirtyMetaRef.current = false;
          setState((prev) => ({ ...prev, meta: rollbackMeta }));
          setStorageError(
            err instanceof Error
              ? `${err.message} (설정을 되돌렸습니다.)`
              : '서버 메타 저장에 실패하여 변경 사항을 되돌렸습니다.'
          );
        });
    }, 600);
  };

  /** Computes changed/deleted log IDs so Firestore only writes modified items. */
  const scheduleSeriesWrite = (nextSeries: SeriesVolume, order: number, forceFullLogs = false) => {
    if (!isAdminRef.current) return;
    dirtySeriesRef.current.add(nextSeries.id);
    const prevSaved = lastSavedSeriesMapRef.current.get(nextSeries.id);

    const prevTimer = seriesSaveTimersRef.current.get(nextSeries.id);
    if (prevTimer) {
      window.clearTimeout(prevTimer);
    }

    const timer = window.setTimeout(() => {
      seriesSaveTimersRef.current.delete(nextSeries.id);

      let includeLogs = true;
      let dirtyLogIds: string[] | undefined;
      let deletedLogIds: string[] | undefined;

      if (!forceFullLogs && prevSaved) {
        const prevLogsById = new Map(prevSaved.logs.map((l) => [l.id, l]));
        const nextIds = new Set(nextSeries.logs.map((l) => l.id));
        dirtyLogIds = nextSeries.logs
          .filter((l) => {
            const old = prevLogsById.get(l.id);
            if (!old) return true;
            return old.updatedAt !== l.updatedAt || old.title !== l.title || old.html !== l.html || old.content !== l.content;
          })
          .map((l) => l.id);
        deletedLogIds = prevSaved.logs.filter((l) => !nextIds.has(l.id)).map((l) => l.id);
        includeLogs = dirtyLogIds.length > 0 || deletedLogIds.length > 0;
      }

      saveSeriesToFirestore(nextSeries, order, {
        includeLogs,
        dirtyLogIds,
        deletedLogIds,
      })
        .then(() => {
          lastSavedSeriesMapRef.current.set(nextSeries.id, nextSeries);
          dirtySeriesRef.current.delete(nextSeries.id);
        })
        .catch((err) => {
          dirtySeriesRef.current.delete(nextSeries.id);
          if (prevSaved) {
            setState((prev) => ({
              ...prev,
              series: prev.series.map((s) => (s.id === nextSeries.id ? prevSaved : s)),
            }));
          }
          setStorageError(
            err instanceof Error
              ? `${err.message} (변경 사항을 되돌렸습니다.)`
              : '서버 로그 저장에 실패하여 변경 사항을 되돌렸습니다.'
          );
        });
    }, 650);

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

  // Keep mobile status bar / PWA title bar color seamlessly matched to active view
  useEffect(() => {
    const color = isAdminRoute || isHome ? '#F7F6F2' : isPair ? '#17110E' : '#0B0B0D';
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'theme-color');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', color);
  }, [isAdminRoute, isHome, isPair]);

  // Instant view switching (no artificial 320ms blocking delay)
  const setView = (view: AppView) => {
    if (view === state.meta.activeView) return;
    setDetailState(null);
    setState((prev) => ({
      ...prev,
      meta: { ...prev.meta, activeView: view },
    }));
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
    scheduleSeriesWrite(created, nextIdx, true);
    setDetailState({
      seriesIndex: nextIdx,
      logId: created.logs[0].id,
      origin: { x: window.innerWidth / 2, y: window.innerHeight / 2 },
    });
  };

  const handleDeleteSeries = (id: string) => {
    if (!isAdmin) return;
    const prevSnapshot = state.series;
    setDetailState(null);
    const pendingTimer = seriesSaveTimersRef.current.get(id);
    if (pendingTimer) {
      window.clearTimeout(pendingTimer);
      seriesSaveTimersRef.current.delete(id);
    }
    dirtySeriesRef.current.delete(id);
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
    deleteSeriesFromFirestore(id)
      .then(() => {
        lastSavedSeriesMapRef.current.delete(id);
      })
      .catch((err) => {
        setState((prev) => ({ ...prev, series: prevSnapshot }));
        setStorageError(
          err instanceof Error
            ? `${err.message} (작품을 되돌렸습니다.)`
            : '서버 작품 삭제에 실패하여 되돌렸습니다.'
        );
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
  };

  if (isAdminRoute) {
    return (
      <>
        <PWAUpdater />
        <OfflineIndicator />
        <Suspense
          fallback={
            <div className="min-h-dvh bg-[#F7F6F2] flex items-center justify-center">
              <CatLoader variant="inline" size="sm" label="loading..." inkColor="#1E3A8A" />
            </div>
          }
        >
          <AdminPage onBackToArchive={goBackToArchive} />
        </Suspense>
      </>
    );
  }

  const openedSeries =
    detailState !== null ? state.series[detailState.seriesIndex] : undefined;

  return (
    <div
      className={`min-h-dvh max-w-full overflow-x-clip relative flex flex-col ${
        isHome
          ? 'bg-[#F7F6F2] text-[#1E3A8A]'
          : isPair
            ? 'bg-[#1D1512] text-[#F3EDE3]'
            : 'archive-rack-bg text-[#F5F5F2]'
      }`}
    >
      <PWAUpdater />
      <OfflineIndicator />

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

      {/* Lightweight 30fps on-demand pointer water-ripple feedback */}
      <WaterRipple tone={isHome ? 'light' : 'dark'} />

      {/* Top Editorial Navigation Bar tailored per view: Paper (MAIN) / Dark Desk (PAIR) / Obsidian (LOG) */}
      <header
        className={`safe-header z-30 min-h-[52px] sm:h-14 flex items-center justify-between gap-2 sm:gap-6 ${
          isHome
            ? 'relative bg-[#F7F6F2]/94 border-b border-[#1E3A8A]/14'
            : isPair
              ? 'relative bg-[#17110E]/92 border-b border-[#F3EDE3]/10'
              : 'relative bg-[#0B0B0D] border-b border-[#F5F5F2]/14'
        }`}
      >
        <div className="flex items-center gap-2 sm:gap-8 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setView('home')}
            className={`min-h-[44px] sm:min-h-0 inline-flex items-center whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              isHome
                ? 'font-playfair italic font-semibold text-[18px] sm:text-[23px] tracking-[0.03em] text-[#1E3A8A] hover:text-[#1D4ED8]'
                : isPair
                  ? 'font-playfair italic font-semibold text-[17px] sm:text-[22px] tracking-[0.04em] text-[#F5EFE7] hover:text-[#D5B286]'
                  : 'font-editorial text-xl sm:text-2xl font-medium tracking-tight text-[#F8F7F1] hover:text-white'
            }`}
          >
            {state.meta.siteTitle}
          </button>

          {(isHome || isPair) && (
            <nav
              aria-label="메인 메뉴"
              className="no-scrollbar flex items-center gap-1 sm:gap-6 px-0.5 sm:px-1 min-w-0 overflow-x-auto"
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
                    className={`relative min-h-[44px] sm:min-h-0 px-1.5 sm:px-0 py-0.5 inline-flex items-center font-ibm-mono text-[10px] sm:text-[10.5px] font-medium tracking-[0.12em] sm:tracking-[0.16em] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      isHome
                        ? isAct
                          ? 'text-[#1E3A8A] border-b border-[#1D4ED8]'
                          : 'text-[#1E3A8A]/55 hover:text-[#1E3A8A]'
                        : isAct
                          ? 'text-[#F5EFE7] border-b border-[#C59A6B]'
                          : 'text-[#F3EDE3]/60 hover:text-[#F5EFE7]'
                    }`}
                  >
                    <span className="sm:hidden">
                      {view === 'home' ? 'MAIN' : view === 'profiles' ? 'PAIR' : 'LOG'}
                    </span>
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-1 sm:gap-4 shrink-0">
          {isBinder && (
            <nav
              aria-label="메인 메뉴"
              className="no-scrollbar flex items-center gap-1 sm:gap-7 overflow-x-auto"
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
                    className={`relative min-h-[44px] sm:min-h-0 px-1.5 sm:px-0 py-1 inline-flex items-center text-[10.5px] sm:text-xs font-bold tracking-[0.06em] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      isAct
                        ? 'text-white'
                        : 'text-[#F8F7F1]/75 hover:text-white'
                    }`}
                  >
                    <span className="sm:hidden">
                      {view === 'home' ? 'MAIN' : view === 'profiles' ? 'PAIR' : 'LOG'}
                    </span>
                    <span className="hidden sm:inline">{label}</span>
                    {isAct && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 right-0 bottom-1.5 sm:-bottom-0.5 h-[2px] bg-[#F8F7F1]"
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          )}

          {/* In-app PWA install trigger (auto-hidden when already installed) */}
          <PWAInstallButton tone={isHome ? 'light' : 'dark'} />

          {/* Unobtrusive admin login / console trigger */}
          <button
            type="button"
            onClick={goToAdmin}
            title={isAdmin ? '관리자 콘솔 (/admin)' : '관리자 로그인 (/admin)'}
            aria-label={isAdmin ? '관리자 콘솔 열기' : '관리자 로그인'}
            className={`inline-flex items-center justify-center gap-1 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 p-1.5 cursor-pointer transition-opacity ${
              isAdmin ? 'opacity-75 hover:opacity-100' : 'opacity-35 hover:opacity-90'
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

        {activeView === 'profiles' && (
          <Suspense fallback={<PairArchiveSkeleton />}>
            <PairArchiveWorkspace />
          </Suspense>
        )}

        {activeView === 'shelf' && (
          <div className="flex flex-col lg:h-[calc(100vh-3.5rem)]">
            {/* Compact Utility Row above Vertical File Rack: Instant Search */}
            <div className="w-full px-4 sm:px-8 py-2.5 bg-[#0B0B0D] border-b border-[#F5F5F2]/10 flex items-center justify-between gap-4 shrink-0">
              <span className="hidden sm:inline font-mono text-[10px] tracking-[0.22em] text-[#4680FF] uppercase">
                DEEP-SEA FILING RACK · {state.series.length} FILES
              </span>
              <div className="ml-auto w-full sm:w-auto">
                <Suspense
                  fallback={
                    <div className="h-8 w-44 rounded-sm skeleton-shimmer-dark" aria-hidden="true" />
                  }
                >
                  <SearchBar
                    variant="dark"
                    series={state.series}
                    onJumpSeries={(idx) => setActiveSeriesIndex(idx)}
                    onOpenSeries={(idx, logId) =>
                      handleOpenSeries(idx, { x: window.innerWidth / 2, y: window.innerHeight / 2 }, logId)
                    }
                  />
                </Suspense>
              </div>
            </div>

            {/* Full-Height Vertical Overlapping File Folder Repository */}
            <Suspense fallback={<ShelfSkeleton />}>
              <BinderDiary
                series={state.series}
                activeIndex={activeSeriesIndex}
                onChangeActive={setActiveSeriesIndex}
                onOpenSeries={(idx, origin) => handleOpenSeries(idx, origin)}
                onUpdateSeries={handleUpdateSeries}
                onAddSeries={handleAddSeries}
                canEdit={isAdmin}
              />
            </Suspense>
          </div>
        )}
      </div>

      {/* Quiet borderless footer (hidden on full-viewport MAIN, PAIR ARCHIVE & desktop LOG ARCHIVE) */}
      <footer className={`relative z-10 px-4 sm:px-8 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] ${(isHome || isPair) ? 'mt-0 hidden' : 'mt-0 lg:hidden bg-[#0B0B0D] border-t border-[#F5F5F2]/14'}`}>
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] text-[#F8F7F1]/82">
          <span>Bianco Archive · 개인 팬덤 · 웹소설 로그 아카이브</span>
          <div className="flex flex-wrap items-center gap-2 sm:gap-4">
            <button
              type="button"
              onClick={() => setView('home')}
              className="min-h-[44px] sm:min-h-0 px-1 inline-flex items-center hover:underline cursor-pointer"
            >
              MAIN
            </button>
            <button
              type="button"
              onClick={() => setView('profiles')}
              className="min-h-[44px] sm:min-h-0 px-1 inline-flex items-center hover:underline cursor-pointer"
            >
              PAIR ARCHIVE
            </button>
            <button
              type="button"
              onClick={() => setView('shelf')}
              className="min-h-[44px] sm:min-h-0 px-1 inline-flex items-center hover:underline cursor-pointer"
            >
              LOG ARCHIVE
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setBackupOpen(true)}
                className="min-h-[44px] sm:min-h-0 px-1 inline-flex items-center hover:underline cursor-pointer"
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
          className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] left-[max(1rem,env(safe-area-inset-left))] sm:left-auto z-[100] sm:max-w-md bg-[#2A1014] border border-[#F87171] text-[#FEE2E2] px-4 py-3 text-xs flex items-start gap-2.5 shadow-lg"
        >
          <AlertCircle className="w-4 h-4 text-[#FCA5A5] shrink-0 mt-0.5" />
          <span className="flex-1 leading-relaxed">{storageError}</span>
          <button
            type="button"
            onClick={() => setStorageError(null)}
            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 -mr-2 -my-2 sm:m-0 flex items-center justify-center cursor-pointer text-[#FEE2E2]/80 hover:text-white"
            aria-label="오류 알림 닫기"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Lazy-loaded Series Detail & Multi-Log Sheet */}
      {openedSeries && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-40 bg-[#040507]/85 flex items-center justify-center p-6">
              <div className="w-full max-w-[1280px] h-[80vh] skeleton-shimmer-dark border border-[#F5F5F2]/15" />
            </div>
          }
        >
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
        </Suspense>
      )}

      {/* Lazy-loaded Wallpaper & Full Backup Drawer (admin only) */}
      {isAdmin && backupOpen && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center">
              <CatLoader variant="inline" size="sm" label="loading..." inkColor="#F5F5F2" />
            </div>
          }
        >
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
              nextState.series.forEach((s, idx) => scheduleSeriesWrite(s, idx, true));
            }}
            onResetDemo={() => {
              setState(INITIAL_ARCHIVE_STATE);
              setDetailState(null);
              scheduleMetaWrite(INITIAL_ARCHIVE_STATE.meta);
              INITIAL_ARCHIVE_STATE.series.forEach((s, idx) => scheduleSeriesWrite(s, idx, true));
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
