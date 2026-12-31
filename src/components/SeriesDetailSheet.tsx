import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bold,
  Code,
  Download,
  Edit3,
  Eye,
  Heading2,
  ImagePlus,
  Italic,
  Minus,
  Plus,
  Quote,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { DuplicateStrategy, LogSortMode, SeriesLog, SeriesVolume } from '../types';
import {
  applyImportedLogs,
  countWords,
  exportSeriesAsHtml,
  exportSeriesLogsAsStandardJson,
  extractAssetIdsFromFileOrEvent,
  generateId,
  isValidIsoDate,
  parseVolumeNumber,
  sanitizeHtml,
  sortLogs,
  storageAdapter,
} from '../modules/storage';
import { ImageSlot } from './ImageSlot';
import { LogJsonImportModal } from './LogJsonImportModal';
import { TurnLogViewer } from './TurnLogViewer';
import {
  fetchLogDetailFromFirestore,
  logNeedsDetailFetch,
} from '../firebase/archiveRepo';
import nauticalChartClean from '../assets/images/nautical_chart_clean.jpg';
import archivalPaperGrain from '../assets/images/archival_paper_grain_1798547951647.jpg';
import creasedDossierPaper from '../assets/images/creased_dossier_paper_1798547179196.jpg';

interface SeriesDetailSheetProps {
  series: SeriesVolume;
  initialLogId?: string;
  revealOrigin?: { x: number; y: number };
  logSortMode: LogSortMode;
  onChangeLogSortMode: (mode: LogSortMode) => void;
  onNotifyError: (message: string) => void;
  onClose: () => void;
  onUpdateSeries: (next: SeriesVolume) => void;
  onDeleteSeries: (id: string) => void;
  canEdit?: boolean;
}

const SORT_OPTIONS: Array<{ value: LogSortMode; label: string }> = [
  { value: 'volume-date', label: '권·날짜순' },
  { value: 'newest', label: '최신순' },
  { value: 'oldest', label: '오래된순' },
  { value: 'title', label: '제목순' },
];

/**
 * Resolves an IndexedDB assetId (or legacy local data URL if present) for previewing attached images.
 */
const AttachedImageThumb: React.FC<{
  assetId: string;
  index: number;
  total: number;
  editable?: boolean;
  onMoveLeft?: () => void;
  onMoveRight?: () => void;
  onRemove?: () => void;
  onZoom?: (url: string) => void;
}> = ({
  assetId,
  index,
  total,
  editable = false,
  onMoveLeft,
  onMoveRight,
  onRemove,
  onZoom,
}) => {
  const [url, setUrl] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let alive = true;
    setMissing(false);
    if (assetId.startsWith('data:image/') || assetId.startsWith('blob:')) {
      setUrl(assetId);
      return;
    }
    storageAdapter
      .getAssetUrl(assetId, { variant: editable ? 'thumb' : 'full' })
      .then((resolved) => {
        if (!alive) return;
        if (resolved) {
          setUrl(resolved);
        } else {
          setUrl(null);
          setMissing(true);
        }
      })
      .catch(() => {
        if (alive) {
          setUrl(null);
          setMissing(true);
        }
      });
    return () => {
      alive = false;
    };
  }, [assetId, editable]);

  if (!editable) {
    /* Reader Mode: Enlarged tactile archival photo plate with cobalt masking tape & click-to-zoom */
    return (
      <figure className="relative bg-[#F5F5F2] p-2 sm:p-2.5 pb-6 shadow-[0_14px_32px_rgba(0,0,0,0.48)] -rotate-[0.35deg] hover:rotate-0 transition-transform">
        <span
          aria-hidden="true"
          className="note-tape-strip absolute -top-2.5 left-6 w-16 h-5 -rotate-[3deg] pointer-events-none z-10"
        />
        <span
          aria-hidden="true"
          className="note-tape-strip absolute -bottom-2 right-7 w-14 h-4 rotate-[2.5deg] pointer-events-none z-10"
        />
        <button
          type="button"
          onClick={() => url && onZoom?.(url)}
          className="block w-full overflow-hidden bg-[#0E1420] cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4680FF]"
          aria-label={`첨부 이미지 ${index + 1} 크게 보기`}
        >
          {url ? (
            <img
              src={url}
              alt={`첨부 이미지 ${index + 1}`}
              loading="lazy"
              decoding="async"
              className="w-full max-h-[680px] object-contain block mx-auto"
            />
          ) : (
            <div className="py-16 text-center text-xs text-[#F5F5EF]/50 px-3">
              {missing ? '저장소에서 찾을 수 없음' : '불러오는 중...'}
            </div>
          )}
        </button>
        <figcaption className="absolute bottom-1.5 inset-x-3 flex items-center justify-between font-mono text-[9.5px] tracking-[0.14em] text-[#0B0B0D]/62 uppercase">
          <span>PLATE · {String(index + 1).padStart(2, '0')}</span>
          <span>클릭하여 확대</span>
        </figcaption>
      </figure>
    );
  }

  return (
    <div className="border border-[#4680FF]/30 bg-[#0D1420] flex flex-col overflow-hidden">
      <div className="aspect-[4/3] w-full bg-[#080D16] flex items-center justify-center overflow-hidden relative">
        {url ? (
          <img
            src={url}
            alt={`첨부 이미지 ${index + 1}`}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="text-[10px] text-[#F5F5EF]/45 px-2 text-center">
            {missing ? '저장소에서 찾을 수 없음' : '불러오는 중...'}
          </span>
        )}
        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 bg-[#4680FF] text-[10px] font-bold text-[#F5F5F2] tabular-nums">
          #{index + 1}
        </span>
      </div>
      <div className="flex items-center justify-between px-2 py-1.5 border-t border-[#F5F5EF]/15 bg-[#080D16]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onMoveLeft}
            disabled={index === 0}
            className="p-1 text-[#F5F5EF] hover:text-[#7AA7FF] disabled:opacity-25 cursor-pointer"
            aria-label="앞으로 이동"
            title="앞으로 이동"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onMoveRight}
            disabled={index === total - 1}
            className="p-1 text-[#F5F5EF] hover:text-[#7AA7FF] disabled:opacity-25 cursor-pointer"
            aria-label="뒤로 이동"
            title="뒤로 이동"
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="p-1 text-[#F5F5EF]/70 hover:text-[#FCA5A5] cursor-pointer"
          aria-label="이미지 삭제"
          title="이미지 삭제"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

/**
 * Resolves `data-inline-asset="<assetId>"` figures inside rendered safe HTML
 * so inline uploaded images stored in IndexedDB display seamlessly without raw URLs.
 */
const SafeHtmlLogRenderer: React.FC<{
  html: string;
  editInlineImages?: boolean;
  onRemoveInlineAsset?: (assetId: string) => void;
  onResizeInlineAsset?: (assetId: string, width: string) => void;
  onReplaceInlineAsset?: (assetId: string, file: File) => void;
}> = ({
  html,
  editInlineImages = false,
  onRemoveInlineAsset,
  onResizeInlineAsset,
  onReplaceInlineAsset,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    let alive = true;
    const figures = Array.from(root.querySelectorAll('figure[data-inline-asset]'));

    figures.forEach((fig) => {
      const assetId = fig.getAttribute('data-inline-asset');
      if (!assetId) return;
      const w = fig.getAttribute('data-width');
      if (w) (fig as HTMLElement).style.maxWidth = w;
      (fig as HTMLElement).style.marginInline = 'auto';

      const img = fig.querySelector('img');
      if (img) {
        storageAdapter.getAssetUrl(assetId).then((url) => {
          if (alive && url) {
            img.src = url;
            img.referrerPolicy = 'no-referrer';
          }
        });
      }

      if (editInlineImages) {
        fig.classList.add('cursor-pointer');
        (fig as HTMLElement).onclick = (e) => {
          e.stopPropagation();
          setSelectedAssetId((prev) => (prev === assetId ? null : assetId));
        };
      }
    });

    return () => {
      alive = false;
    };
  }, [html, editInlineImages]);

  return (
    <div className="relative">
      <div
        ref={containerRef}
        className="log-prose"
        dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }}
      />
      {editInlineImages && selectedAssetId && (
        <div className="sticky bottom-4 mt-4 inline-flex flex-wrap items-center gap-1.5 bg-[#0A0F14] border border-[#F5F5EF]/35 px-3 py-2 shadow-sm z-20">
          <span className="text-[10px] font-semibold tracking-wider uppercase text-[#F5F5EF]/70 mr-1">
            삽입 이미지 편집
          </span>
          {(['60%', '80%', '100%'] as const).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => onResizeInlineAsset?.(selectedAssetId, sz)}
              className="lbl cursor-pointer hover:bg-[#4680FF] hover:text-[#F5F5EF]"
            >
              {sz}
            </button>
          ))}
          <button
            type="button"
            onClick={() => replaceInputRef.current?.click()}
            className="lbl cursor-pointer hover:bg-[#F5F5EF] hover:text-[#0A0F14]"
          >
            교체
          </button>
          <button
            type="button"
            onClick={() => {
              onRemoveInlineAsset?.(selectedAssetId);
              setSelectedAssetId(null);
            }}
            className="lbl cursor-pointer hover:bg-[#991B1B] hover:text-[#F5F5EF] hover:border-[#991B1B]"
          >
            삭제
          </button>
          <button
            type="button"
            onClick={() => setSelectedAssetId(null)}
            className="p-1 cursor-pointer"
            aria-label="닫기"
          >
            <X className="w-3.5 h-3.5" />
          </button>
          <input
            ref={replaceInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f && selectedAssetId) onReplaceInlineAsset?.(selectedAssetId, f);
              e.target.value = '';
            }}
          />
        </div>
      )}
    </div>
  );
};

interface DraftSnapshot {
  volume: number;
  date: string;
  title: string;
  chapterCode: string;
  summary: string;
  tagsInput: string;
  html: string;
  images: string[];
}

type PendingAction =
  | { type: 'close' }
  | { type: 'select-log'; logId: string }
  | { type: 'add-log' }
  | { type: 'exit-edit' };

export const SeriesDetailSheet: React.FC<SeriesDetailSheetProps> = ({
  series,
  initialLogId,
  revealOrigin,
  logSortMode,
  onChangeLogSortMode,
  onNotifyError,
  onClose,
  onUpdateSeries,
  onDeleteSeries,
  canEdit = false,
}) => {
  const defaultVolume = useMemo(() => parseVolumeNumber(series.code, 1), [series.code]);

  const sortedLogs = useMemo(
    () => sortLogs(series.logs, logSortMode, defaultVolume),
    [series.logs, logSortMode, defaultVolume]
  );

  const [selectedLogId, setSelectedLogId] = useState<string>(
    initialLogId && series.logs.some((l) => l.id === initialLogId)
      ? initialLogId
      : sortedLogs[0]?.id ?? series.logs[0]?.id ?? ''
  );
  const [editMode, setEditMode] = useState(false);
  const [editorTab, setEditorTab] = useState<'html' | 'preview'>('html');
  const [metaEditing, setMetaEditing] = useState(false);

  const [draftVolume, setDraftVolume] = useState<number>(defaultVolume);
  const [draftDate, setDraftDate] = useState<string>('');
  const [draftHtml, setDraftHtml] = useState('');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftCode, setDraftCode] = useState('');
  const [draftSummary, setDraftSummary] = useState('');
  const [draftTagsInput, setDraftTagsInput] = useState('');
  const [draftImages, setDraftImages] = useState<string[]>([]);
  const [baselineSnapshot, setBaselineSnapshot] = useState<DraftSnapshot | null>(null);

  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [validationNotice, setValidationNotice] = useState<string | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const [imageDropActive, setImageDropActive] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [pendingDeleteLogId, setPendingDeleteLogId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importInitialFile, setImportInitialFile] = useState<File | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [turnDirty, setTurnDirty] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const inlineImgInputRef = useRef<HTMLInputElement>(null);
  const galleryImgInputRef = useRef<HTMLInputElement>(null);
  const turnSaveActionRef = useRef<(() => boolean) | null>(null);

  const [hydratedLogs, setHydratedLogs] = useState<Record<string, SeriesLog>>({});
  const [loadingLogId, setLoadingLogId] = useState<string | null>(null);

  const rawActiveLog = useMemo(
    () => sortedLogs.find((l) => l.id === selectedLogId) ?? sortedLogs[0],
    [sortedLogs, selectedLogId]
  );

  const activeLog = useMemo(() => {
    if (!rawActiveLog) return undefined;
    const cached = hydratedLogs[rawActiveLog.id];
    if (cached && logNeedsDetailFetch(rawActiveLog)) {
      return {
        ...rawActiveLog,
        ...cached,
      };
    }
    return rawActiveLog;
  }, [rawActiveLog, hydratedLogs]);

  // Lazy-fetch heavy contentChunks/htmlChunks/turns ONLY when this specific log is opened
  useEffect(() => {
    if (!rawActiveLog || !logNeedsDetailFetch(rawActiveLog)) return;
    if (hydratedLogs[rawActiveLog.id]) return;
    let alive = true;
    setLoadingLogId(rawActiveLog.id);
    fetchLogDetailFromFirestore(series.id, rawActiveLog.id)
      .then((detail) => {
        if (!alive) return;
        if (detail) {
          setHydratedLogs((prev) => ({ ...prev, [rawActiveLog.id]: detail }));
        }
      })
      .finally(() => {
        if (alive) setLoadingLogId((cur) => (cur === rawActiveLog.id ? null : cur));
      });
    return () => {
      alive = false;
    };
  }, [series.id, rawActiveLog?.id]);

  const buildSnapshotFromLog = (log: SeriesLog): DraftSnapshot => ({
    volume:
      typeof log.volume === 'number' && Number.isFinite(log.volume)
        ? log.volume
        : parseVolumeNumber(log.chapterCode, defaultVolume),
    date: (log.date ?? '').trim(),
    title: log.title,
    chapterCode: log.chapterCode,
    summary: log.summary,
    tagsInput: Array.isArray(log.tags) ? log.tags.join(', ') : '',
    html: log.draftHtml ?? log.html ?? log.content ?? '',
    images: Array.isArray(log.images) ? [...log.images] : [],
  });

  const hydrateDraftFromLog = (log: SeriesLog) => {
    const snap = buildSnapshotFromLog(log);
    setDraftVolume(snap.volume);
    setDraftDate(snap.date);
    setDraftTitle(snap.title);
    setDraftCode(snap.chapterCode);
    setDraftSummary(snap.summary);
    setDraftTagsInput(snap.tagsInput);
    setDraftHtml(snap.html);
    setDraftImages(snap.images);
    setBaselineSnapshot(snap);
    setValidationNotice(null);
  };

  useEffect(() => {
    if (activeLog) {
      hydrateDraftFromLog(activeLog);
    }
  }, [activeLog?.id, activeLog?.content, activeLog?.html, loadingLogId]);

  useEffect(() => {
    if (!canEdit) {
      setEditMode(false);
      setMetaEditing(false);
      setImportModalOpen(false);
      setImportInitialFile(null);
      setShowDeleteConfirm(false);
      setPendingDeleteLogId(null);
      setTurnDirty(false);
    }
  }, [canEdit]);

  const isTurnBasedLog = Array.isArray(activeLog?.turns);

  const isDirty = useMemo(() => {
    if (isTurnBasedLog) return turnDirty;
    if (!editMode || !activeLog || !baselineSnapshot) return false;
    if (draftVolume !== baselineSnapshot.volume) return true;
    if (draftDate.trim() !== baselineSnapshot.date) return true;
    if (draftTitle !== baselineSnapshot.title) return true;
    if (draftCode !== baselineSnapshot.chapterCode) return true;
    if (draftSummary !== baselineSnapshot.summary) return true;
    if (draftTagsInput !== baselineSnapshot.tagsInput) return true;
    if (draftHtml !== baselineSnapshot.html) return true;
    if (draftImages.length !== baselineSnapshot.images.length) return true;
    for (let i = 0; i < draftImages.length; i += 1) {
      if (draftImages[i] !== baselineSnapshot.images[i]) return true;
    }
    return false;
  }, [
    isTurnBasedLog,
    turnDirty,
    editMode,
    activeLog,
    baselineSnapshot,
    draftVolume,
    draftDate,
    draftTitle,
    draftCode,
    draftSummary,
    draftTagsInput,
    draftHtml,
    draftImages,
  ]);

  // Warn browser tab reload/close when there are unsaved changes
  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const executePendingAction = (action: PendingAction) => {
    if (action.type === 'close') {
      onClose();
    } else if (action.type === 'select-log') {
      setSelectedLogId(action.logId);
      setValidationNotice(null);
    } else if (action.type === 'add-log') {
      performAddLog();
    } else if (action.type === 'exit-edit') {
      if (activeLog) hydrateDraftFromLog(activeLog);
      setEditMode(false);
    }
  };

  const requestActionWithDirtyCheck = (action: PendingAction) => {
    if (isDirty) {
      setPendingAction(action);
      return;
    }
    executePendingAction(action);
  };

  // Escape key closes detail sheet (with unsaved guard)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (lightboxUrl) {
        setLightboxUrl(null);
        return;
      }
      if (importModalOpen) {
        setImportModalOpen(false);
        setImportInitialFile(null);
        return;
      }
      if (pendingAction) {
        setPendingAction(null);
        return;
      }
      if (pendingDeleteLogId) {
        setPendingDeleteLogId(null);
        return;
      }
      if (!metaEditing && !showDeleteConfirm) {
        requestActionWithDirtyCheck({ type: 'close' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxUrl, importModalOpen, pendingAction, pendingDeleteLogId, metaEditing, showDeleteConfirm, isDirty]);

  const handleSaveLog = (): boolean => {
    if (!activeLog) return false;
    if (isTurnBasedLog) {
      return turnSaveActionRef.current ? turnSaveActionRef.current() : true;
    }
    const trimmedDate = draftDate.trim();
    if (trimmedDate && !isValidIsoDate(trimmedDate)) {
      setValidationNotice('날짜는 YYYY-MM-DD 형식이어야 합니다. 비워두면 날짜 없음으로 저장됩니다.');
      return false;
    }
    setValidationNotice(null);

    const safeVolume = Number.isFinite(draftVolume) && draftVolume >= 0 ? Math.floor(draftVolume) : defaultVolume;
    const cleaned = sanitizeHtml(draftHtml);
    const parsedTags = draftTagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const now = new Date().toISOString();

    const updatedLog: SeriesLog = {
      ...activeLog,
      volume: safeVolume,
      date: trimmedDate,
      title: draftTitle.trim() || '제목 없는 로그',
      chapterCode: draftCode.trim() || `VOL. ${String(safeVolume).padStart(2, '0')}`,
      summary: draftSummary.trim(),
      tags: parsedTags,
      images: [...draftImages],
      html: cleaned,
      content: cleaned,
      draftHtml: undefined,
      wordCount: countWords(cleaned),
      updatedAt: now,
    };

    onUpdateSeries({
      ...series,
      updatedAt: now,
      logs: series.logs.map((l) => (l.id === activeLog.id ? updatedLog : l)),
    });

    const nextSnap: DraftSnapshot = {
      volume: safeVolume,
      date: trimmedDate,
      title: updatedLog.title,
      chapterCode: updatedLog.chapterCode,
      summary: updatedLog.summary,
      tagsInput: parsedTags.join(', '),
      html: cleaned,
      images: [...draftImages],
    };
    setDraftHtml(cleaned);
    setDraftTitle(updatedLog.title);
    setDraftCode(updatedLog.chapterCode);
    setDraftSummary(updatedLog.summary);
    setDraftTagsInput(parsedTags.join(', '));
    setDraftDate(trimmedDate);
    setDraftVolume(safeVolume);
    setBaselineSnapshot(nextSnap);
    setSavedNotice('저장됨');
    setTimeout(() => setSavedNotice(null), 2000);
    return true;
  };

  const insertAtCaret = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      setDraftHtml((prev) => `${prev}\n${snippet}`);
      return;
    }
    const start = el.selectionStart ?? draftHtml.length;
    const end = el.selectionEnd ?? draftHtml.length;
    const next = draftHtml.slice(0, start) + snippet + draftHtml.slice(end);
    setDraftHtml(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const wrapSelection = (openTag: string, closeTag: string, placeholder = '') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const selected = draftHtml.slice(start, end) || placeholder;
    const next = draftHtml.slice(0, start) + openTag + selected + closeTag + draftHtml.slice(end);
    setDraftHtml(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + openTag.length, start + openTag.length + selected.length);
    });
  };

  const handleInsertImageFiles = async (files: File[]) => {
    setUploadingImages(true);
    try {
      for (const file of files) {
        const uploaded = await storageAdapter.uploadImage(file, { maxDimension: 2000 });
        const figHtml = `\n<figure data-inline-asset="${uploaded.assetId}" data-width="100%">\n  <img alt="${file.name.replace(/"/g, '')}" src="" />\n  <figcaption>${file.name.replace(/\.[^.]+$/, '')}</figcaption>\n</figure>\n`;
        insertAtCaret(figHtml);
      }
      if (!editMode) setEditMode(true);
    } catch (err) {
      onNotifyError(err instanceof Error ? err.message : '이미지 업로드에 실패했습니다.');
    } finally {
      setUploadingImages(false);
    }
  };

  const handleAddGalleryImages = async (files: File[]) => {
    if (files.length === 0) return;
    setUploadingImages(true);
    try {
      const uploadedIds: string[] = [];
      for (const file of files) {
        const uploaded = await storageAdapter.uploadImage(file, { maxDimension: 2000 });
        uploadedIds.push(uploaded.assetId);
      }
      setDraftImages((prev) => [...prev, ...uploadedIds]);
      if (!editMode) setEditMode(true);
    } catch (err) {
      onNotifyError(err instanceof Error ? err.message : '이미지 업로드에 실패했습니다.');
    } finally {
      setUploadingImages(false);
    }
  };

  const handleMoveGalleryImage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draftImages.length) return;
    setDraftImages((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const handleRemoveGalleryImage = (idx: number) => {
    setDraftImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleRemoveInlineAsset = (assetId: string) => {
    const doc = new DOMParser().parseFromString(draftHtml, 'text/html');
    const fig = doc.querySelector(`figure[data-inline-asset="${assetId}"]`);
    if (fig) fig.remove();
    const next = doc.body.innerHTML;
    setDraftHtml(next);
    storageAdapter.deleteAsset(assetId).catch(() => {});
    if (activeLog) {
      const cleaned = sanitizeHtml(next);
      onUpdateSeries({
        ...series,
        logs: series.logs.map((l) =>
          l.id === activeLog.id
            ? { ...l, html: cleaned, content: cleaned, draftHtml: undefined }
            : l
        ),
      });
    }
  };

  const handleResizeInlineAsset = (assetId: string, width: string) => {
    const doc = new DOMParser().parseFromString(draftHtml, 'text/html');
    const fig = doc.querySelector(`figure[data-inline-asset="${assetId}"]`);
    if (fig) fig.setAttribute('data-width', width);
    const next = doc.body.innerHTML;
    setDraftHtml(next);
    if (activeLog) {
      const cleaned = sanitizeHtml(next);
      onUpdateSeries({
        ...series,
        logs: series.logs.map((l) =>
          l.id === activeLog.id
            ? { ...l, html: cleaned, content: cleaned, draftHtml: undefined }
            : l
        ),
      });
    }
  };

  const handleReplaceInlineAsset = async (oldAssetId: string, file: File) => {
    try {
      const uploaded = await storageAdapter.uploadImage(file, { maxDimension: 2000 });
      const doc = new DOMParser().parseFromString(draftHtml, 'text/html');
      const fig = doc.querySelector(`figure[data-inline-asset="${oldAssetId}"]`);
      if (fig) {
        fig.setAttribute('data-inline-asset', uploaded.assetId);
        const img = fig.querySelector('img');
        if (img) img.setAttribute('alt', file.name);
      }
      const next = doc.body.innerHTML;
      const cleaned = sanitizeHtml(next);
      setDraftHtml(cleaned);
      storageAdapter.deleteAsset(oldAssetId).catch(() => {});
      if (activeLog) {
        onUpdateSeries({
          ...series,
          logs: series.logs.map((l) =>
            l.id === activeLog.id
              ? { ...l, html: cleaned, content: cleaned, draftHtml: undefined }
              : l
          ),
        });
      }
    } catch (err) {
      onNotifyError(err instanceof Error ? err.message : '이미지 교체에 실패했습니다.');
    }
  };

  const performAddLog = () => {
    const nextNum = String(series.logs.length + 1).padStart(2, '0');
    const today = new Date().toISOString().slice(0, 10);
    const newLog: SeriesLog = {
      id: generateId('log'),
      volume: defaultVolume,
      date: today,
      chapterCode: `CH. ${nextNum}`,
      title: `새 로그 ${nextNum}`,
      summary: '',
      tags: [],
      images: [],
      content: '<p>여기에 본문을 작성하거나 이미지를 업로드하세요.</p>',
      html: '<p>여기에 본문을 작성하거나 이미지를 업로드하세요.</p>',
      wordCount: 22,
      updatedAt: new Date().toISOString(),
    };
    onUpdateSeries({
      ...series,
      updatedAt: new Date().toISOString(),
      logs: [...series.logs, newLog],
    });
    setSelectedLogId(newLog.id);
    setEditMode(true);
    setEditorTab('html');
    hydrateDraftFromLog(newLog);
  };

  const handleConfirmDeleteLog = (id: string) => {
    if (series.logs.length <= 1) {
      setPendingDeleteLogId(null);
      return;
    }
    const remaining = series.logs.filter((l) => l.id !== id);
    onUpdateSeries({ ...series, updatedAt: new Date().toISOString(), logs: remaining });
    if (selectedLogId === id) {
      const nextSorted = sortLogs(remaining, logSortMode, defaultVolume);
      const nextLog = nextSorted[0];
      setSelectedLogId(nextLog.id);
      setEditMode(false);
      hydrateDraftFromLog(nextLog);
    }
    setPendingDeleteLogId(null);
    setSavedNotice('로그 삭제됨');
    setTimeout(() => setSavedNotice(null), 1800);
  };

  const handleConfirmJsonImport = (
    incoming: SeriesLog[],
    strategy: DuplicateStrategy,
    options?: { applySeriesMeta?: boolean }
  ) => {
    const { logs: merged, added, overwritten, skipped } = applyImportedLogs(
      series.logs,
      incoming,
      strategy
    );
    const now = new Date().toISOString();
    const firstTurnLog = incoming.find((l) => Array.isArray(l.turns));
    const shouldSyncMeta = Boolean(options?.applySeriesMeta && firstTurnLog);

    const nextSeries: SeriesVolume = {
      ...series,
      updatedAt: now,
      logs: merged,
      ...(shouldSyncMeta && firstTurnLog
        ? {
            title: firstTurnLog.title || series.title,
            subtitle: firstTurnLog.subtitle ?? series.subtitle,
            author: firstTurnLog.author ?? series.author,
            tags:
              Array.isArray(firstTurnLog.tags) && firstTurnLog.tags.length > 0
                ? firstTurnLog.tags
                : series.tags,
            year: firstTurnLog.createdAt
              ? firstTurnLog.createdAt.slice(0, 4)
              : firstTurnLog.date
                ? firstTurnLog.date.slice(0, 4)
                : series.year,
            cover: firstTurnLog.cover?.imageUrl
              ? {
                  ...series.cover,
                  assetId: undefined,
                  fallbackSrc: firstTurnLog.cover.imageUrl,
                  alt: `${firstTurnLog.title || series.title} 표지`,
                }
              : series.cover,
          }
        : {}),
    };

    onUpdateSeries(nextSeries);
    if (firstTurnLog) {
      const targetId =
        merged.find((l) => l.id === firstTurnLog.id)?.id ??
        merged[merged.length - 1]?.id;
      if (targetId) {
        setSelectedLogId(targetId);
        setEditMode(false);
      }
    } else {
      const nextSorted = sortLogs(merged, logSortMode, defaultVolume);
      if (nextSorted.length > 0 && !merged.some((l) => l.id === selectedLogId)) {
        setSelectedLogId(nextSorted[0].id);
      }
    }

    const totalTurnHint = firstTurnLog?.turns ? ` · ${firstTurnLog.turns.length}턴 / ${firstTurnLog.wordCount.toLocaleString()}자` : '';
    setImportStatus(
      `가져오기 완료 — 추가 ${added}건 · 덮어쓰기 ${overwritten}건 · 건너뛰기 ${skipped}건${totalTurnHint}`
    );
    setTimeout(() => setImportStatus(null), 5000);
  };

  const handleUpdateSingleLog = (nextLog: SeriesLog) => {
    onUpdateSeries({
      ...series,
      updatedAt: new Date().toISOString(),
      logs: series.logs.map((l) => (l.id === nextLog.id ? nextLog : l)),
    });
  };

  const rx = revealOrigin ? `${revealOrigin.x}px` : '50%';
  const ry = revealOrigin ? `${revealOrigin.y}px` : '50%';

  const activeLogDisplayImages = editMode ? draftImages : activeLog?.images ?? [];
  const latestDateLabel =
    activeLog?.date?.trim() || series.year?.trim() || '';

  return (
    <>
      {/* Pure black desk backdrop (Ref 2 Nautical Log framing) */}
      <div
        role="presentation"
        onClick={() => requestActionWithDirtyCheck({ type: 'close' })}
        className="fixed inset-0 z-40 bg-[#040507]/92 flex flex-col items-center justify-center p-0 lg:p-3 overflow-hidden"
      >
        {/* Quiet floating italic serif caption above spread (Ref 2) */}
        <div
          aria-hidden="true"
          className="hidden lg:block mb-1.5 font-editorial italic text-base tracking-[0.06em] text-[#F5F5F2]/85 pointer-events-none select-none"
        >
          {series.title}
        </div>

        {/* Relative wrapper hosting peeking blue/slate/paper backing file folders */}
        <div className="relative w-full h-full lg:w-[95vw] lg:max-w-[1680px] lg:h-[86vh]">
          {/* Layered backing cobalt & slate folder tabs peeking behind open notebook (Ref 2) */}
          <div
            aria-hidden="true"
            className="hidden lg:block absolute -top-2.5 left-12 w-36 h-6 bg-[#2F52C4] rounded-t-md pointer-events-none shadow-lg"
          />
          <div
            aria-hidden="true"
            className="hidden lg:block absolute -top-2 left-52 w-28 h-5 bg-[#DCD9CE] rounded-t-md pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="hidden lg:block absolute top-16 -left-2.5 w-5 h-32 bg-[#2B4CB8] rounded-l-md pointer-events-none shadow-lg"
          />
          <div
            aria-hidden="true"
            className="hidden lg:block absolute top-24 -right-2.5 w-5 h-28 bg-[#8FA8C8] rounded-r-md pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="hidden lg:block absolute -bottom-2 right-14 w-32 h-5 bg-[#2A479C] rounded-b-md pointer-events-none"
          />

        {/* Two-Page Spread Note */}
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${series.title} 상세 및 로그 편집`}
          onClick={(e) => e.stopPropagation()}
          style={
            {
              '--reveal-x': rx,
              '--reveal-y': ry,
            } as React.CSSProperties
          }
          className="note-spread-open relative w-full h-full flex flex-col bg-[#0C1220] border-0 lg:border lg:border-[#F5F5F2]/20 shadow-[0_32px_90px_rgba(0,0,0,0.86)] overflow-hidden"
          onDragOver={(e) => {
            if (!canEdit) return;
            const hasJson = Array.from(e.dataTransfer.items ?? []).some(
              (item) => item.kind === 'file' && (item.type === 'application/json' || item.type === '')
            );
            if (hasJson) e.preventDefault();
          }}
          onDrop={(e) => {
            if (!canEdit) return;
            const jsonFile = Array.from(e.dataTransfer.files ?? []).find((f) =>
              f.name.toLowerCase().endsWith('.json')
            );
            if (jsonFile) {
              e.preventDefault();
              setImportInitialFile(jsonFile);
              setImportModalOpen(true);
            }
          }}
        >
          {/* Compact Top Archival Ribbon */}
          <div className="shrink-0 z-30 bg-[#080C15] border-b border-[#4680FF]/55 pt-[max(0.625rem,env(safe-area-inset-top))] pb-2.5 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:px-6 sm:pt-2.5 flex items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="px-2 py-0.5 bg-[#4680FF] text-[#F5F5F2] font-mono text-[10px] font-bold tracking-[0.1em] shrink-0">
                {series.code}
              </span>
              <h2 className="font-editorial text-base sm:text-lg font-medium text-[#F5F5F2] truncate">
                {series.title}
              </h2>
              <span className="hidden sm:inline text-xs text-[#F5F5F2]/55 truncate">
                · {series.author}
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => exportSeriesAsHtml(series)}
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 border border-[#F5F5F2]/25 text-[#F5F5F2] text-[10.5px] font-bold hover:border-[#4680FF] hover:text-[#4680FF] cursor-pointer transition-colors"
                title="HTML 파일로 내보내기"
              >
                <Download className="w-3 h-3" />
                HTML
              </button>
              <button
                type="button"
                onClick={() => exportSeriesLogsAsStandardJson(series)}
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 border border-[#F5F5F2]/25 text-[#F5F5F2] text-[10.5px] font-bold hover:border-[#4680FF] hover:text-[#4680FF] cursor-pointer transition-colors"
                title="표준 { logs: [] } JSON 파일로 내보내기"
              >
                <Download className="w-3 h-3" />
                JSON
              </button>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setImportInitialFile(null);
                    setImportModalOpen(true);
                  }}
                  className="inline-flex items-center justify-center gap-1 min-h-[44px] sm:min-h-0 px-2.5 py-1 border border-[#F5F5F2]/30 text-[#F5F5F2] text-[10.5px] font-bold hover:bg-[#4680FF] hover:border-[#4680FF] cursor-pointer transition-colors"
                  title="JSON 로그 가져오기"
                >
                  <Upload className="w-3 h-3" />
                  가져오기
                </button>
              )}
              <button
                type="button"
                onClick={() => requestActionWithDirtyCheck({ type: 'close' })}
                className="inline-flex items-center justify-center gap-1 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 px-3 py-1 bg-[#F5F5F2] text-[#0B0B0D] text-[11px] font-bold hover:bg-[#4680FF] hover:text-[#F5F5F2] cursor-pointer transition-colors"
                title="닫기 (ESC)"
              >
                <X className="w-3.5 h-3.5" />
                <span>닫기</span>
              </button>
            </div>
          </div>

          {/* Import status banner */}
          {importStatus && (
            <div className="shrink-0 bg-[#4680FF] text-[#F5F5F2] text-xs font-bold px-5 py-1.5 flex items-center justify-between">
              <span>{importStatus}</span>
              <button
                type="button"
                onClick={() => setImportStatus(null)}
                className="cursor-pointer"
                aria-label="알림 닫기"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Two-Page Spread Body (Left: Nautical Collage Cover / Right: Intro + Full Log Reader & Editor) */}
          <div className="relative flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
            {/* Subtle center notebook fold shadow between pages on desktop */}
            <div
              aria-hidden="true"
              className="note-paper-spine hidden lg:block absolute inset-y-0 left-[41.6667%] -translate-x-1/2 w-10 z-20 pointer-events-none"
            />

            {/* ===== LEFT PAGE: Tactile Nautical Scrapbook Collage (Ref 2 — Enlarged Cover, No Rigid Boxes) ===== */}
            <aside className="relative lg:col-span-5 lg:h-full lg:overflow-y-auto bg-[#ECEAE1] text-[#0B0B0D] p-5 sm:p-6 xl:p-7 flex flex-col gap-5 overflow-x-hidden">
              {/* Cobalt blue folder backing strip peeking from left edge */}
              <span
                aria-hidden="true"
                className="absolute inset-y-3 left-0 w-2.5 bg-[#3256C9] pointer-events-none z-10"
              />

              {/* Cotton paper grain + creased paper collage scrap */}
              <img
                src={archivalPaperGrain}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-52 pointer-events-none select-none"
                style={{ mixBlendMode: 'multiply' }}
              />
              <img
                src={creasedDossierPaper}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute top-2 -left-6 w-[62%] h-[42%] object-cover opacity-35 -rotate-[3deg] pointer-events-none select-none"
                style={{ mixBlendMode: 'multiply' }}
              />

              {/* Layered vintage cobalt bathymetric nautical chart scrap */}
              <img
                src={nauticalChartClean}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute -bottom-6 -right-8 w-[90%] max-w-[460px] h-auto object-contain opacity-28 rotate-[4deg] pointer-events-none select-none"
                style={{ mixBlendMode: 'multiply' }}
              />

              {/* Metallic binder clip gripping top-left edge */}
              <svg
                aria-hidden="true"
                viewBox="0 0 64 56"
                className="hidden sm:block absolute top-4 left-0 w-12 h-11 text-[#1D232E] pointer-events-none select-none z-30 drop-shadow-[0_4px_6px_rgba(0,0,0,0.32)]"
              >
                <rect x="6" y="16" width="24" height="26" rx="2" fill="currentColor" />
                <path d="M18 16 C18 4, 48 6, 48 16" fill="none" stroke="#6B7A90" strokeWidth="2.8" strokeLinecap="round" />
                <path d="M18 42 C18 52, 46 50, 46 40" fill="none" stroke="#6B7A90" strokeWidth="2.8" strokeLinecap="round" />
              </svg>

              {/* Wire paper clip perched top-right edge */}
              <svg
                aria-hidden="true"
                viewBox="0 0 32 72"
                className="hidden sm:block absolute top-4 right-5 w-5 h-12 text-[#27468C] pointer-events-none select-none z-30 opacity-85"
              >
                <path
                  d="M10 60 V14 C10 6 22 6 22 14 V50 C22 56 14 56 14 50 V20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>

              {/* Top Collage Header laid directly on textured paper (zero outer card border) */}
              <div className="relative z-10 flex items-start justify-between gap-3 pt-1 pl-3 sm:pl-6">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="font-mono text-[10px] font-bold tracking-[0.2em] text-[#2857C9] uppercase">
                      {series.code}
                    </span>
                    <span className="font-mono text-[9px] text-[#0B0B0D]/45">
                      {latestDateLabel || ''}
                    </span>
                  </div>
                  <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#0B0B0D] leading-tight break-keep">
                    {series.title}
                  </h1>
                  {series.subtitle && (
                    <p className="font-script text-xl text-[#2857C9] leading-tight mt-0.5 truncate">
                      {series.subtitle}
                    </p>
                  )}
                </div>

                {/* Archival cobalt stamp ornament */}
                <div
                  aria-hidden="true"
                  className="shrink-0 w-14 h-16 border-2 border-dashed border-[#2857C9]/75 bg-[#F5F5F2]/80 flex flex-col items-center justify-center text-center rotate-[4deg] pointer-events-none select-none shadow-sm"
                >
                  <span className="font-mono text-[7px] tracking-[0.14em] text-[#0B0B0D]/55">LOG</span>
                  <span className="font-mono text-[10px] font-bold text-[#2857C9] tabular-nums leading-tight">
                    {series.year || (latestDateLabel ? latestDateLabel.slice(0, 4) : 'DOC')}
                  </span>
                  <span className="w-6 h-px bg-[#2857C9]/55 my-0.5" />
                  <span className="font-mono text-[7px] tracking-[0.12em] text-[#0B0B0D]/60">
                    {series.logs.length}EA
                  </span>
                </div>
              </div>

              {/* ENLARGED Taped Hero Cover Print (dominant focal centerpiece of Left Page!) */}
              <div className="relative z-10 pl-1 pr-2 sm:px-3">
                <div className="relative bg-white p-2 sm:p-3 pb-7 shadow-[0_16px_36px_rgba(11,11,13,0.24)] -rotate-[1deg] hover:rotate-0 transition-transform">
                  {/* Translucent cobalt masking tape holding top corners */}
                  <span
                    aria-hidden="true"
                    className="note-tape-strip absolute -top-2.5 left-8 w-20 h-5 -rotate-[4deg] pointer-events-none z-20"
                  />
                  <span
                    aria-hidden="true"
                    className="note-tape-strip absolute -bottom-2 right-8 w-16 h-4 rotate-[3deg] pointer-events-none z-20"
                  />

                  <ImageSlot
                    value={series.cover}
                    alt={`${series.title} 표지`}
                    emptyLabel="대표 표지 이미지 업로드 · 드래그 · Ctrl+V"
                    allowEdit={canEdit}
                    maxDimension={2000}
                    onChange={(nextCover) => {
                      if (!canEdit) return;
                      onUpdateSeries({
                        ...series,
                        cover: nextCover ?? { alt: `${series.title} 표지` },
                        updatedAt: new Date().toISOString(),
                      });
                    }}
                    className="w-full aspect-[4/5] max-h-[420px] overflow-hidden bg-[#DCE4EE]"
                    compactControls
                    fallbackNode={
                      <div
                        className="w-full h-full p-6 flex flex-col justify-between"
                        style={{ backgroundColor: '#111E36', color: '#F5F5F2' }}
                      >
                        <span className="font-mono text-[10px] tracking-[0.2em] text-[#7AA7FF]">{series.code}</span>
                        <div>
                          <span className="block font-editorial text-3xl leading-tight line-clamp-3">{series.title}</span>
                          {series.subtitle && (
                            <span className="block font-script text-xl text-[#7AA7FF] mt-1">{series.subtitle}</span>
                          )}
                        </div>
                        <span className="text-[11px] opacity-75 truncate">{series.author}</span>
                      </div>
                    }
                  />

                  {/* Hanging vertical luggage-style author tag (Ref 2 Tempest tag nod) */}
                  <div
                    aria-hidden="true"
                    className="hidden sm:flex flex-col items-center justify-center absolute -right-4 top-1/3 w-8 py-3 px-1 bg-[#DCE3EE] text-[#0B0B0D] shadow-[0_8px_16px_rgba(11,11,13,0.22)] border-t-4 border-[#2857C9] rotate-[3deg] pointer-events-none select-none"
                  >
                    <span className="w-2 h-2 rounded-full border border-[#0B0B0D]/45 bg-[#ECEAE1] mb-1.5" />
                    <span className="[writing-mode:vertical-rl] font-editorial italic text-[11px] font-medium tracking-wider max-h-[96px] truncate">
                      {series.author || series.code}
                    </span>
                  </div>

                  {/* Polaroid bottom handwritten note line */}
                  <div className="absolute bottom-1.5 inset-x-3 flex items-center justify-between text-[10px] font-mono tracking-[0.12em] text-[#0B0B0D]/62">
                    <span className="truncate">{series.author || 'ARCHIVE'}</span>
                    <span className="font-bold text-[#2857C9] tabular-nums">
                      {series.logs.length} LOGS
                    </span>
                  </div>
                </div>

                {/* Compact edit trigger directly below enlarged print */}
                <div className="mt-3 flex items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2 font-mono text-[10px] text-[#0B0B0D]/62 tabular-nums">
                    <span className="font-bold text-[#2857C9]">BY</span>
                    <span className="truncate max-w-[140px]">{series.author || '—'}</span>
                    <span>·</span>
                    <span>{latestDateLabel || '—'}</span>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setMetaEditing((v) => !v)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#0B0B0D] text-[#F5F5F2] text-[10.5px] font-bold hover:bg-[#4680FF] cursor-pointer transition-colors"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>{metaEditing ? '편집 닫기' : '정보 편집'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Wrapper for Metadata Inline Editor (preserved 100%) */}
              <div className="relative z-10 px-1">

                {/* Metadata Inline Editor (preserved 100%) */}
                {canEdit && metaEditing && (
                  <div className="mt-4 pt-3 border-t border-[#0B0B0D]/20 space-y-2 text-xs">
                    <input
                      type="text"
                      value={series.title}
                      onChange={(e) => onUpdateSeries({ ...series, title: e.target.value })}
                      placeholder="작품명"
                      className="home-retro-input w-full bg-white border border-[#0B0B0D]/25 px-2.5 py-1.5 text-sm font-editorial text-[#0B0B0D] focus:border-[#4680FF] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={series.subtitle}
                      onChange={(e) => onUpdateSeries({ ...series, subtitle: e.target.value })}
                      placeholder="영문 부제"
                      className="home-retro-input w-full bg-white border border-[#0B0B0D]/25 px-2.5 py-1.5 text-xs text-[#0B0B0D] focus:border-[#4680FF] focus:outline-none"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={series.author}
                        onChange={(e) => onUpdateSeries({ ...series, author: e.target.value })}
                        placeholder="작가"
                        className="home-retro-input bg-white border border-[#0B0B0D]/25 px-2 py-1.5 text-xs text-[#0B0B0D] focus:border-[#4680FF] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={series.year}
                        onChange={(e) => onUpdateSeries({ ...series, year: e.target.value })}
                        placeholder="연도"
                        className="home-retro-input bg-white border border-[#0B0B0D]/25 px-2 py-1.5 text-xs tabular-nums text-[#0B0B0D] focus:border-[#4680FF] focus:outline-none"
                      />
                    </div>
                    <input
                      type="text"
                      value={series.pairings.join(', ')}
                      onChange={(e) =>
                        onUpdateSeries({
                          ...series,
                          pairings: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      placeholder="페어링 (쉼표 구분)"
                      className="home-retro-input w-full bg-white border border-[#0B0B0D]/25 px-2.5 py-1.5 text-xs text-[#0B0B0D] focus:border-[#4680FF] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={series.characters.join(', ')}
                      onChange={(e) =>
                        onUpdateSeries({
                          ...series,
                          characters: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      placeholder="등장인물 (쉼표 구분)"
                      className="home-retro-input w-full bg-white border border-[#0B0B0D]/25 px-2.5 py-1.5 text-xs text-[#0B0B0D] focus:border-[#4680FF] focus:outline-none"
                    />
                    <textarea
                      rows={3}
                      value={series.synopsis}
                      onChange={(e) => onUpdateSeries({ ...series, synopsis: e.target.value })}
                      placeholder="작품 소개"
                      className="home-retro-input w-full bg-white border border-[#0B0B0D]/25 px-2.5 py-1.5 text-xs text-[#0B0B0D] focus:border-[#4680FF] focus:outline-none"
                    />
                    <label className="flex items-center justify-between text-[11px] text-[#0B0B0D]/75">
                      <span>책등 컬러</span>
                      <input
                        type="color"
                        value={series.spineColor}
                        onChange={(e) => onUpdateSeries({ ...series, spineColor: e.target.value })}
                        className="w-8 h-6 border border-[#0B0B0D]/25 cursor-pointer"
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Tactile Collage Index Slip List (layered notebook index notes) */}
              <div className="relative z-10 note-slip-edge bg-[#F5F5F2]/92 p-3.5 sm:p-4 flex flex-col gap-2.5 shadow-[0_10px_22px_rgba(11,11,13,0.12)]">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10.5px] font-bold tracking-[0.14em] text-[#2857C9] tabular-nums">
                    INDEX ({series.logs.length})
                  </span>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => requestActionWithDirtyCheck({ type: 'add-log' })}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#4680FF] text-[#F5F5F2] text-[10.5px] font-bold hover:bg-[#3168E3] cursor-pointer transition-colors"
                    >
                      <Plus className="w-3 h-3" />
                      로그 추가
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-1" role="group" aria-label="로그 정렬 방식">
                  {SORT_OPTIONS.map((opt) => {
                    const active = logSortMode === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onChangeLogSortMode(opt.value)}
                        className={`text-[10px] font-bold py-1 border cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#0B0B0D] text-[#F5F5F2] border-[#0B0B0D]'
                            : 'bg-white/80 text-[#0B0B0D]/70 border-[#0B0B0D]/20 hover:border-[#4680FF] hover:text-[#4680FF]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                <ul className="space-y-1 max-h-[260px] lg:max-h-[300px] overflow-y-auto pr-0.5">
                  {sortedLogs.map((log) => {
                    const isSel = activeLog?.id === log.id;
                    const volNo =
                      typeof log.volume === 'number' && Number.isFinite(log.volume)
                        ? log.volume
                        : parseVolumeNumber(log.chapterCode, defaultVolume);
                    const dateLabel = (log.date ?? '').trim() || '날짜 없음';
                    return (
                      <li
                        key={log.id}
                        className={`group flex items-start gap-2 px-3 py-2 border-l-2 transition-colors ${
                          isSel
                            ? 'bg-[#111E36] border-[#4680FF] text-[#F5F5F2]'
                            : 'bg-white/65 border-[#0B0B0D]/15 text-[#0B0B0D] hover:border-[#4680FF] hover:bg-white'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (log.id === activeLog?.id) return;
                            requestActionWithDirtyCheck({ type: 'select-log', logId: log.id });
                          }}
                          className="flex-1 min-w-0 text-left cursor-pointer"
                        >
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] tracking-[0.06em] uppercase opacity-80 tabular-nums">
                            <span className={`font-bold ${isSel ? 'text-[#7AA7FF]' : 'text-[#2857C9]'}`}>
                              {Array.isArray(log.turns) ? `${log.turns.length}T` : `V${volNo}`}
                            </span>
                            <span>·</span>
                            <span>{dateLabel}</span>
                            {Array.isArray(log.turns) ? (
                              <>
                                <span>·</span>
                                <span>{log.wordCount.toLocaleString()}자</span>
                              </>
                            ) : (
                              log.images && log.images.length > 0 && (
                                <>
                                  <span>·</span>
                                  <span>IMG {log.images.length}</span>
                                </>
                              )
                            )}
                          </div>
                          <p className="font-editorial text-sm font-medium truncate mt-0.5">
                            {log.title || '(제목 없음)'}
                          </p>
                        </button>

                        {canEdit && series.logs.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setPendingDeleteLogId(log.id)}
                            className={`p-1 cursor-pointer shrink-0 ${
                              isSel ? 'text-[#F5F5F2]/65 hover:text-[#FCA5A5]' : 'text-[#0B0B0D]/45 hover:text-[#991B1B]'
                            }`}
                            aria-label="로그 삭제"
                            title="로그 삭제"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>

              {canEdit && (
                <div className="relative z-10 mt-auto pt-1">
                  {showDeleteConfirm ? (
                    <div className="border border-[#991B1B] p-3 bg-[#FFF1F2] space-y-2">
                      <p className="text-xs font-medium text-[#7F1D1D]">
                        이 작품과 모든 로그를 삭제할까요?
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => onDeleteSeries(series.id)}
                          className="px-3 py-1 bg-[#991B1B] text-[#F5F5F2] text-[11px] font-bold cursor-pointer"
                        >
                          삭제 확인
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowDeleteConfirm(false)}
                          className="px-3 py-1 border border-[#0B0B0D]/30 text-[#0B0B0D] text-[11px] font-bold cursor-pointer"
                        >
                          취소
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowDeleteConfirm(true)}
                      className="text-[11px] font-medium text-[#0B0B0D]/55 hover:text-[#991B1B] underline underline-offset-4 transition-colors cursor-pointer"
                    >
                      작품 삭제
                    </button>
                  )}
                </div>
              )}
            </aside>

            {/* ===== RIGHT PAGE: Deep-Sea Nautical Log Reader & Editor (All blue accents, enlarged plates) ===== */}
            <main
              className={`relative lg:col-span-7 lg:h-full lg:overflow-y-auto p-5 sm:p-7 lg:p-9 bg-[#0C1220] text-[#F5F5F2] border-t-2 lg:border-t-0 lg:border-l border-[#4680FF]/35 ${
                dropActive ? 'ring-2 ring-inset ring-[#4680FF]' : ''
              }`}
              onDragOver={(e) => {
                if (!editMode) return;
                const hasImg = Array.from(e.dataTransfer.items ?? []).some(
                  (i) => i.kind === 'file' && i.type.startsWith('image/')
                );
                if (hasImg) {
                  e.preventDefault();
                  setDropActive(true);
                }
              }}
              onDragLeave={() => setDropActive(false)}
              onDrop={(e) => {
                if (!editMode) return;
                const files = extractAssetIdsFromFileOrEvent(e.dataTransfer);
                if (files.length > 0) {
                  e.preventDefault();
                  setDropActive(false);
                  handleInsertImageFiles(files);
                }
              }}
            >
              {/* Faint circular cobalt bathymetric chart watermark inside right notebook page */}
              <img
                src={nauticalChartClean}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="pointer-events-none select-none fixed lg:absolute right-0 top-12 w-[360px] max-w-[60%] opacity-[0.07] mix-blend-screen"
                style={{
                  maskImage: 'radial-gradient(circle, rgba(0,0,0,1) 40%, rgba(0,0,0,0) 75%)',
                  WebkitMaskImage: 'radial-gradient(circle, rgba(0,0,0,1) 40%, rgba(0,0,0,0) 75%)',
                }}
              />

              {/* Quiet perimeter edge registration corners */}
              <span aria-hidden="true" className="hidden lg:block absolute top-3 right-3 w-4 h-4 border-t border-r border-[#4680FF]/65 pointer-events-none" />
              <span aria-hidden="true" className="hidden lg:block absolute bottom-3 right-3 w-4 h-4 border-b border-r border-[#4680FF]/45 pointer-events-none" />

              {/* Pinned warm archival off-white Overview slip card (Ref 2 right-page pinned memo note!) */}
              <div className="relative z-10 max-w-4xl mx-auto mb-7 note-slip-edge bg-[#EFECE3] text-[#11151E] px-5 py-4 shadow-[0_10px_24px_rgba(0,0,0,0.42)] rotate-[0.3deg]">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 32 72"
                  className="hidden sm:block absolute -top-4 right-7 w-4 h-10 text-[#2857C9] pointer-events-none select-none"
                >
                  <path
                    d="M10 60 V14 C10 6 22 6 22 14 V50 C22 56 14 56 14 50 V20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                </svg>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <span className="font-mono text-[10px] tracking-[0.2em] text-[#2857C9] font-bold uppercase">
                    OVERVIEW · {series.code}
                  </span>
                  {(series.pairings.length > 0 || series.characters.length > 0 || series.tags.length > 0) && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                      {[...series.pairings, ...series.characters].map((item) => (
                        <span key={item} className="px-2 py-0.5 bg-[#111E36] text-[#F5F5F2] font-medium">
                          {item}
                        </span>
                      ))}
                      {series.tags.slice(0, 4).map((tag) => (
                        <span key={tag} className="font-mono text-[#2857C9] font-bold">
                          #{tag.replace(/^#/, '')}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                {series.synopsis && (
                  <p className="text-[13px] leading-[1.72] text-[#11151E]/88 whitespace-pre-wrap break-keep">
                    {series.synopsis}
                  </p>
                )}
              </div>
            {activeLog ? (
              isTurnBasedLog ? (
                <div className="max-w-4xl mx-auto space-y-4">
                  {canEdit && series.logs.length > 1 && (
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setPendingDeleteLogId(activeLog.id)}
                        className="lbl hover:bg-[#991B1B] hover:border-[#991B1B] hover:text-[#F5F5EF] cursor-pointer py-1 px-3 transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>이 로그 삭제</span>
                      </button>
                    </div>
                  )}
                  <TurnLogViewer
                    log={activeLog}
                    defaultVolume={defaultVolume}
                    onUpdateLog={handleUpdateSingleLog}
                    onDirtyChange={setTurnDirty}
                    onNotifyError={onNotifyError}
                    saveActionRef={turnSaveActionRef}
                    canEdit={canEdit}
                  />
                </div>
              ) : (
              <div className="max-w-3xl mx-auto">
                {/* Editor / Reader Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-6 border-b border-[#F5F5EF]/15">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)] tabular-nums">
                    <span className="lbl lbl-sheet">
                      VOL. {editMode ? draftVolume : activeLog.volume ?? defaultVolume}
                    </span>
                    <span>{(editMode ? draftDate : activeLog.date) || '날짜 없음'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{countWords(editMode ? draftHtml : activeLog.html).toLocaleString()}자</span>
                    {isDirty && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#7AA7FF] font-bold">미저장 변경됨</span>
                      </>
                    )}
                    {savedNotice && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#7AA7FF] font-bold">{savedNotice}</span>
                      </>
                    )}
                  </div>

                  {canEdit && (
                    <div className="flex items-center gap-2">
                      {series.logs.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setPendingDeleteLogId(activeLog.id)}
                          className="lbl hover:bg-[#991B1B] hover:border-[#991B1B] hover:text-[#F5F5EF] cursor-pointer py-1.5 px-3 transition-colors"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>삭제</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (editMode) {
                            requestActionWithDirtyCheck({ type: 'exit-edit' });
                          } else {
                            hydrateDraftFromLog(activeLog);
                            setEditMode(true);
                          }
                        }}
                        className={`lbl cursor-pointer py-1.5 px-3 transition-colors ${
                          editMode ? '' : 'lbl-cobalt'
                        }`}
                      >
                        {editMode ? <Eye className="w-3 h-3" /> : <Edit3 className="w-3 h-3" />}
                        <span>{editMode ? '읽기 모드' : '편집 모드'}</span>
                      </button>
                      {editMode && (
                        <button
                          type="button"
                          onClick={handleSaveLog}
                          className="lbl bg-[#4680FF] border-[#4680FF] text-[#F5F5F2] font-bold cursor-pointer py-1.5 px-4"
                        >
                          <Save className="w-3 h-3" />
                          <span>저장</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {validationNotice && (
                  <div className="mb-4 border border-[#F87171]/60 bg-[#2A1014] px-3.5 py-2.5 text-xs text-[#FEE2E2] flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#FCA5A5] shrink-0" />
                    <span>{validationNotice}</span>
                  </div>
                )}

                {canEdit && editMode ? (
                  <div
                    className="space-y-4"
                    onPaste={(e) => {
                      // Allow Ctrl+V image paste anywhere inside editor (routes to gallery unless textarea focused)
                      const files = extractAssetIdsFromFileOrEvent(e.clipboardData);
                      if (files.length === 0) return;
                      if (document.activeElement === textareaRef.current) return;
                      e.preventDefault();
                      handleAddGalleryImages(files);
                    }}
                  >
                    {/* Structured Fields: Volume, Date, Code, Title */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <label className="sm:col-span-2 flex flex-col gap-1 text-[10px] font-bold text-[#F5F5EF]/70">
                        <span>권 번호</span>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          value={draftVolume}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            setDraftVolume(Number.isFinite(val) && val >= 0 ? val : 0);
                          }}
                          className="bg-[#0D141D] border border-[#F5F5EF]/25 focus:border-[#4680FF] px-2.5 py-2 text-xs text-[#F5F5EF] tabular-nums focus:outline-none"
                        />
                      </label>
                      <label className="sm:col-span-4 flex flex-col gap-1 text-[10px] font-bold text-[#F5F5EF]/70">
                        <span className="flex items-center justify-between">
                          <span>날짜 (비워두면 맨 뒤 정렬)</span>
                          {draftDate && (
                            <button
                              type="button"
                              onClick={() => setDraftDate('')}
                              className="text-[#7AA7FF] hover:underline cursor-pointer"
                            >
                              지우기
                            </button>
                          )}
                        </span>
                        <input
                          type="date"
                          value={draftDate}
                          onChange={(e) => setDraftDate(e.target.value)}
                          className="bg-[#0D141D] border border-[#F5F5EF]/25 focus:border-[#4680FF] px-2.5 py-2 text-xs text-[#F5F5EF] tabular-nums focus:outline-none"
                        />
                      </label>
                      <label className="sm:col-span-2 flex flex-col gap-1 text-[10px] font-bold text-[#F5F5EF]/70">
                        <span>표기 코드</span>
                        <input
                          type="text"
                          value={draftCode}
                          onChange={(e) => setDraftCode(e.target.value)}
                          placeholder="CH. 01"
                          className="bg-[#0D141D] border border-[#F5F5EF]/25 focus:border-[#4680FF] px-2.5 py-2 text-xs font-semibold text-[#F5F5EF] focus:outline-none"
                        />
                      </label>
                      <label className="sm:col-span-4 flex flex-col gap-1 text-[10px] font-bold text-[#F5F5EF]/70">
                        <span>태그 (쉼표 구분)</span>
                        <input
                          type="text"
                          value={draftTagsInput}
                          onChange={(e) => setDraftTagsInput(e.target.value)}
                          placeholder="태그1, 태그2"
                          className="bg-[#0D141D] border border-[#F5F5EF]/25 focus:border-[#4680FF] px-2.5 py-2 text-xs text-[#F5F5EF] focus:outline-none"
                        />
                      </label>
                    </div>

                    <input
                      type="text"
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      placeholder="로그 제목"
                      className="w-full bg-[#0D141D] border border-[#F5F5EF]/25 focus:border-[#4680FF] px-3 py-2 font-editorial text-lg text-[#F5F5EF] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={draftSummary}
                      onChange={(e) => setDraftSummary(e.target.value)}
                      placeholder="한 줄 요약 (검색 및 목록 표시용)"
                      className="w-full bg-[#0D141D] border border-[#F5F5EF]/25 focus:border-[#4680FF] px-3 py-2 text-xs text-[#F5F5EF] focus:outline-none"
                    />

                    {/* Multi-Image Attachment Manager (NO URL input — File Picker, Drag, Paste, 2000px resize) */}
                    <section
                      className={`border p-3.5 space-y-3 transition-colors ${
                        imageDropActive
                          ? 'border-[#4680FF] bg-[#4680FF]/12'
                          : 'border-[#F5F5EF]/20 bg-[#0D141D]'
                      }`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setImageDropActive(true);
                      }}
                      onDragLeave={() => setImageDropActive(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setImageDropActive(false);
                        const files = extractAssetIdsFromFileOrEvent(e.dataTransfer);
                        if (files.length > 0) handleAddGalleryImages(files);
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-[#F5F5EF]">
                            첨부 이미지 ({draftImages.length}장)
                          </p>
                          <p className="text-[10px] text-[#F5F5EF]/55">
                            파일 선택 · 드래그 · Ctrl+V 붙여넣기 지원 (긴 변 최대 2000px 자동 축소, IndexedDB 저장)
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={uploadingImages}
                          onClick={() => galleryImgInputRef.current?.click()}
                          className="lbl bg-[#F5F5EF] text-[#0A0F14] border-[#F5F5EF] hover:bg-[#4680FF] hover:border-[#4680FF] hover:text-[#F5F5F2] cursor-pointer py-1 px-3 disabled:opacity-50"
                        >
                          <ImagePlus className="w-3 h-3" />
                          <span>{uploadingImages ? '처리 중...' : '이미지 추가'}</span>
                        </button>
                        <input
                          ref={galleryImgInputRef}
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={(e) => {
                            const files = Array.from(e.target.files ?? []);
                            if (files.length > 0) handleAddGalleryImages(files);
                            e.target.value = '';
                          }}
                        />
                      </div>

                      {draftImages.length > 0 ? (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          {draftImages.map((assetId, idx) => (
                            <AttachedImageThumb
                              key={`${assetId}-${idx}`}
                              assetId={assetId}
                              index={idx}
                              total={draftImages.length}
                              editable
                              onMoveLeft={() => handleMoveGalleryImage(idx, -1)}
                              onMoveRight={() => handleMoveGalleryImage(idx, 1)}
                              onRemove={() => handleRemoveGalleryImage(idx)}
                            />
                          ))}
                        </div>
                      ) : (
                        <div
                          onClick={() => galleryImgInputRef.current?.click()}
                          className="border border-dashed border-[#F5F5EF]/25 py-5 text-center text-[11px] text-[#F5F5EF]/55 cursor-pointer hover:border-[#4680FF] hover:text-[#F5F5EF]"
                        >
                          여기에 이미지를 드래그하거나 클릭해 여러 장을 업로드하세요.
                        </div>
                      )}
                    </section>

                    {/* Rich / Raw HTML + Inline Image Upload Toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0D141D] border border-[#F5F5EF]/15 px-3 py-2">
                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          onClick={() => wrapSelection('<h2>', '</h2>', '소제목')}
                          className="p-1.5 hover:bg-[#F5F5EF]/10 cursor-pointer"
                          title="소제목"
                        >
                          <Heading2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => wrapSelection('<strong>', '</strong>', '강조')}
                          className="p-1.5 hover:bg-[#F5F5EF]/10 cursor-pointer"
                          title="굵게"
                        >
                          <Bold className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => wrapSelection('<em>', '</em>', '기울임')}
                          className="p-1.5 hover:bg-[#F5F5EF]/10 cursor-pointer"
                          title="기울임"
                        >
                          <Italic className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => wrapSelection('<blockquote>', '</blockquote>', '인용 문장')}
                          className="p-1.5 hover:bg-[#F5F5EF]/10 cursor-pointer"
                          title="인용"
                        >
                          <Quote className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => insertAtCaret('\n<hr />\n')}
                          className="p-1.5 hover:bg-[#F5F5EF]/10 cursor-pointer"
                          title="장면 구분선"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => wrapSelection('<p>', '</p>', '문단 내용')}
                          className="p-1.5 hover:bg-[#F5F5EF]/10 cursor-pointer"
                          title="문단 태그"
                        >
                          <Code className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-px h-4 bg-[#F5F5EF]/20 mx-1" />
                        <button
                          type="button"
                          onClick={() => inlineImgInputRef.current?.click()}
                          className="lbl lbl-cobalt cursor-pointer py-1 px-2.5"
                          title="커서 위치에 이미지 업로드·삽입 (긴 변 2000px)"
                        >
                          <ImagePlus className="w-3 h-3" />
                          <span>본문 삽입</span>
                        </button>
                        <input
                          ref={inlineImgInputRef}
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={(e) => {
                            const files = Array.from(e.target.files ?? []);
                            if (files.length > 0) handleInsertImageFiles(files);
                            e.target.value = '';
                          }}
                        />
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setEditorTab('html')}
                          className={`lbl cursor-pointer ${
                            editorTab === 'html'
                              ? 'bg-[#4680FF] border-[#4680FF] text-[#F5F5EF]'
                              : 'lbl-muted'
                          }`}
                        >
                          HTML 편집
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditorTab('preview')}
                          className={`lbl cursor-pointer ${
                            editorTab === 'preview'
                              ? 'bg-[#4680FF] border-[#4680FF] text-[#F5F5EF]'
                              : 'lbl-muted'
                          }`}
                        >
                          미리보기
                        </button>
                      </div>
                    </div>

                    {editorTab === 'html' ? (
                      <div>
                        <textarea
                          ref={textareaRef}
                          value={draftHtml}
                          onChange={(e) => setDraftHtml(e.target.value)}
                          onPaste={(e) => {
                            const files = extractAssetIdsFromFileOrEvent(e.clipboardData);
                            if (files.length > 0) {
                              e.preventDefault();
                              handleInsertImageFiles(files);
                            }
                          }}
                          rows={16}
                          placeholder="<p>여기에 본문 또는 HTML을 작성하세요. 이미지를 드래그하거나 Ctrl+V로 붙여넣으면 2000px로 최적화되어 IndexedDB에 저장됩니다.</p>"
                          className="w-full bg-[#0D141D] border border-[#F5F5EF]/25 focus:border-[#4680FF] p-4 font-mono text-xs sm:text-[13px] leading-relaxed text-[#F5F5EF] focus:outline-none"
                        />
                      </div>
                    ) : (
                      <div className="border border-[#F5F5EF]/20 bg-[#0D141D] p-6 sm:p-8 min-h-[360px]">
                        <h1 className="font-editorial text-3xl font-medium mb-2">{draftTitle}</h1>
                        {draftSummary && (
                          <p className="text-sm text-[var(--muted)] italic mb-6 pb-4 border-b border-[#F5F5EF]/15">
                            {draftSummary}
                          </p>
                        )}
                        <SafeHtmlLogRenderer
                          html={draftHtml}
                          editInlineImages
                          onRemoveInlineAsset={handleRemoveInlineAsset}
                          onResizeInlineAsset={handleResizeInlineAsset}
                          onReplaceInlineAsset={handleReplaceInlineAsset}
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <article className="space-y-8">
                    <header>
                      <div className="flex flex-wrap items-center gap-2 mb-2 text-[11px] text-[#7AA7FF] tabular-nums">
                        <span className="font-bold">
                          VOL. {activeLog.volume ?? defaultVolume}
                        </span>
                        <span className="text-[#F5F5EF]/50">·</span>
                        <span className="text-[#F5F5EF]/75">{activeLog.date || '날짜 없음'}</span>
                      </div>
                      <h1 className="font-editorial text-3xl sm:text-4xl font-medium leading-tight text-balance">
                        {activeLog.title || '(제목 없음)'}
                      </h1>
                      {activeLog.summary && (
                        <p className="font-editorial italic text-base text-[var(--muted)] mt-2.5">
                          {activeLog.summary}
                        </p>
                      )}
                      {activeLog.tags && activeLog.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-3">
                          {activeLog.tags.map((tag) => (
                            <span
                              key={tag}
                              className="px-2.5 py-0.5 rounded-full bg-[#F5F5EF] text-[#0A0F14] text-[10px] font-bold"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </header>

                    {activeLogDisplayImages.length > 0 && (
                      <div
                        className={`grid gap-6 ${
                          activeLogDisplayImages.length === 1
                            ? 'grid-cols-1'
                            : 'grid-cols-1 md:grid-cols-2'
                        }`}
                      >
                        {activeLogDisplayImages.map((assetId, idx) => (
                          <AttachedImageThumb
                            key={`${assetId}-${idx}`}
                            assetId={assetId}
                            index={idx}
                            total={activeLogDisplayImages.length}
                            onZoom={(u) => setLightboxUrl(u)}
                          />
                        ))}
                      </div>
                    )}

                    <SafeHtmlLogRenderer
                      html={activeLog.html}
                      editInlineImages={canEdit}
                      onRemoveInlineAsset={handleRemoveInlineAsset}
                      onResizeInlineAsset={handleResizeInlineAsset}
                      onReplaceInlineAsset={handleReplaceInlineAsset}
                    />
                  </article>
                )}
              </div>
              )
            ) : null}
          </main>
          </div>
        </div>
        </div>

        {/* Quiet floating date below open notebook spread (Ref 2) */}
        <div
          aria-hidden="true"
          className="hidden lg:block mt-1.5 font-editorial italic text-sm tracking-[0.12em] text-[#F5F5F2]/65 pointer-events-none select-none"
        >
          {latestDateLabel || series.code}
        </div>
      </div>

      {/* Full-Screen Image Lightbox Zoom Viewer */}
      {lightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="이미지 확대 보기"
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-[105] bg-[#040507]/94 flex items-center justify-center p-4 sm:p-8 cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="확대 닫기"
            className="absolute top-4 right-4 inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#4680FF] text-[#F5F5F2] text-xs font-bold cursor-pointer hover:bg-[#3168E3]"
          >
            <X className="w-4 h-4" />
            닫기
          </button>
          <img
            src={lightboxUrl}
            alt="확대 이미지"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-full object-contain shadow-[0_24px_80px_rgba(0,0,0,0.85)] cursor-default"
          />
        </div>
      )}

      {/* JSON Import Modal */}
      {canEdit && importModalOpen && (
        <LogJsonImportModal
          existingLogs={series.logs}
          defaultVolume={defaultVolume}
          initialFile={importInitialFile}
          onClose={() => {
            setImportModalOpen(false);
            setImportInitialFile(null);
          }}
          onConfirmImport={handleConfirmJsonImport}
        />
      )}

      {/* Unsaved Changes Confirmation Modal */}
      {pendingAction && (
        <div
          className="fixed inset-0 z-[95] bg-[#0A0F14]/88 flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-label="저장하지 않은 변경 사항 경고"
        >
          <div className="w-full max-w-md bg-[#0A0F14] border border-[#4680FF] p-6 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#7AA7FF] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-editorial text-lg text-[#F5F5EF]">
                  저장하지 않은 변경 사항이 있습니다
                </h3>
                <p className="text-xs text-[#F5F5EF]/70 mt-1 leading-relaxed">
                  이대로 닫거나 다른 로그로 이동하면 편집 중인 내용이 사라집니다.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="lbl cursor-pointer px-3.5 py-1.5"
              >
                계속 편집
              </button>
              <button
                type="button"
                onClick={() => {
                  const action = pendingAction;
                  setPendingAction(null);
                  if (activeLog) hydrateDraftFromLog(activeLog);
                  executePendingAction(action);
                }}
                className="lbl border-[#F87171] text-[#FCA5A5] hover:bg-[#991B1B] hover:text-[#F5F5EF] cursor-pointer px-3.5 py-1.5"
              >
                저장 안 함
              </button>
              <button
                type="button"
                onClick={() => {
                  const ok = handleSaveLog();
                  if (!ok) {
                    setPendingAction(null);
                    return;
                  }
                  const action = pendingAction;
                  setPendingAction(null);
                  executePendingAction(action);
                }}
                className="lbl bg-[#4680FF] border-[#4680FF] text-[#F5F5F2] font-bold cursor-pointer px-4 py-1.5"
              >
                저장 후 이동
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Log Confirmation Modal */}
      {pendingDeleteLogId && (
        <div
          className="fixed inset-0 z-[95] bg-[#0A0F14]/88 flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-label="로그 삭제 확인"
        >
          <div className="w-full max-w-sm bg-[#0A0F14] border border-[#F87171] p-6 space-y-4">
            <h3 className="font-editorial text-lg text-[#F5F5EF]">이 로그를 삭제할까요?</h3>
            <p className="text-xs text-[#F5F5EF]/70 leading-relaxed">
              삭제된 로그는 되돌릴 수 없습니다. 필요하면 먼저 JSON 백업을 내려받으세요.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteLogId(null)}
                className="lbl cursor-pointer px-3.5 py-1.5"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => handleConfirmDeleteLog(pendingDeleteLogId)}
                className="lbl bg-[#991B1B] border-[#991B1B] text-[#F5F5EF] font-bold cursor-pointer px-4 py-1.5"
              >
                삭제 확인
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
