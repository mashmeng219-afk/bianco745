import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Brain,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  ImagePlus,
  Plus,
  Save,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { LogTurn, SeriesLog, TurnImage, TurnReply } from '../types';
import {
  countTurnsCharacters,
  exportSingleLogJson,
  extractAssetIdsFromFileOrEvent,
  isPrologueTurn,
  storageAdapter,
} from '../modules/storage';
import { MarkdownSafeRenderer, ResolvedSafeImage } from './MarkdownSafeRenderer';

const TURNS_PER_PAGE = 10;

interface TurnLogViewerProps {
  log: SeriesLog;
  defaultVolume: number;
  onUpdateLog: (next: SeriesLog) => void;
  onDirtyChange: (dirty: boolean) => void;
  onNotifyError: (message: string) => void;
  saveActionRef?: React.MutableRefObject<(() => boolean) | null>;
  canEdit?: boolean;
}

type ViewerTab = 'turns' | 'memories' | 'note';

function extractImageMeta(img: TurnImage): { src: string; alt: string; caption?: string } | null {
  if (typeof img === 'string') {
    const trimmed = img.trim();
    return trimmed ? { src: trimmed, alt: '첨부 이미지' } : null;
  }
  if (!img || typeof img !== 'object') return null;
  if (typeof img.assetId === 'string' && img.assetId.trim()) {
    return {
      src: `idb:${img.assetId.trim()}`,
      alt: typeof img.alt === 'string' ? img.alt : '첨부 이미지',
      caption: typeof img.caption === 'string' ? img.caption : undefined,
    };
  }
  const url =
    typeof img.imageUrl === 'string'
      ? img.imageUrl
      : typeof img.url === 'string'
        ? img.url
        : typeof img.src === 'string'
          ? img.src
          : '';
  if (!url.trim()) return null;
  return {
    src: url.trim(),
    alt: typeof img.alt === 'string' ? img.alt : '첨부 이미지',
    caption: typeof img.caption === 'string' ? img.caption : undefined,
  };
}

const TurnImagesList: React.FC<{
  images?: TurnImage[];
  editable?: boolean;
  onRemove?: (idx: number) => void;
}> = ({ images, editable = false, onRemove }) => {
  if (!Array.isArray(images) || images.length === 0) return null;
  return (
    <div className="mt-3 space-y-2">
      {images.map((raw, idx) => {
        const meta = extractImageMeta(raw);
        if (!meta) return null;
        return (
          <div key={`${meta.src}-${idx}`} className="relative">
            <ResolvedSafeImage src={meta.src} alt={meta.alt} caption={meta.caption} />
            {editable && (
              <button
                type="button"
                onClick={() => onRemove?.(idx)}
                className="absolute top-2 right-2 p-1.5 bg-[#0A0F14]/90 border border-[#F87171]/60 text-[#FCA5A5] hover:bg-[#991B1B] hover:text-white cursor-pointer"
                aria-label="이미지 제거"
                title="이미지 제거"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
};

export const TurnLogViewer: React.FC<TurnLogViewerProps> = ({
  log,
  defaultVolume,
  onUpdateLog,
  onDirtyChange,
  onNotifyError,
  saveActionRef,
  canEdit = false,
}) => {
  const turns = useMemo(() => (Array.isArray(log.turns) ? log.turns : []), [log.turns]);
  const memories = useMemo(() => (Array.isArray(log.memories) ? log.memories : []), [log.memories]);
  const totalTurns = turns.length;
  const totalPages = Math.max(1, Math.ceil(totalTurns / TURNS_PER_PAGE));

  const [tab, setTab] = useState<ViewerTab>('turns');
  const [page, setPage] = useState(0);
  const [jumpInput, setJumpInput] = useState('');
  const [activeReplyMap, setActiveReplyMap] = useState<Record<number, number>>({});
  const [editingTurnIdx, setEditingTurnIdx] = useState<number | null>(null);
  const [draftTurn, setDraftTurn] = useState<LogTurn | null>(null);
  const [draftReplyIdx, setDraftReplyIdx] = useState(0);
  const [draftNote, setDraftNote] = useState(log.userNote ?? '');
  const [noteDirty, setNoteDirty] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pendingScrollTurn, setPendingScrollTurn] = useState<number | null>(null);
  const [turnSavedBadge, setTurnSavedBadge] = useState<number | null>(null);
  const [noteSavedBadge, setNoteSavedBadge] = useState(false);

  const userImgInputRef = useRef<HTMLInputElement>(null);
  const replyImgInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setPage(0);
    setTab('turns');
    setEditingTurnIdx(null);
    setDraftTurn(null);
    setActiveReplyMap({});
    setDraftNote(log.userNote ?? '');
    setNoteDirty(false);
    onDirtyChange(false);
  }, [log.id]);

  useEffect(() => {
    setDraftNote(log.userNote ?? '');
    setNoteDirty(false);
  }, [log.userNote]);

  useEffect(() => {
    if (!canEdit) {
      setEditingTurnIdx(null);
      setDraftTurn(null);
      setNoteDirty(false);
    }
  }, [canEdit]);

  useEffect(() => {
    onDirtyChange(canEdit && (editingTurnIdx !== null || noteDirty));
  }, [canEdit, editingTurnIdx, noteDirty]);

  useEffect(() => {
    if (pendingScrollTurn === null) return;
    const id = `turn-card-${log.id}-${pendingScrollTurn}`;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      setPendingScrollTurn(null);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [pendingScrollTurn, page, log.id]);

  const pageStart = page * TURNS_PER_PAGE;
  const visibleTurns = useMemo(
    () => turns.slice(pageStart, pageStart + TURNS_PER_PAGE),
    [turns, pageStart]
  );

  const totalChars = useMemo(() => countTurnsCharacters(turns), [turns]);

  const handleJumpToTurn = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(jumpInput.trim(), 10);
    if (!Number.isFinite(num) || num < 1 || num > totalTurns) return;
    const targetIdx = num - 1;
    const targetPage = Math.floor(targetIdx / TURNS_PER_PAGE);
    setTab('turns');
    setPage(targetPage);
    setPendingScrollTurn(targetIdx);
  };

  const startEditTurn = (idx: number) => {
    if (!canEdit) return;
    const src = turns[idx];
    if (!src) return;
    let clone: LogTurn;
    try {
      clone = JSON.parse(JSON.stringify(src)) as LogTurn;
    } catch {
      clone = { ...src };
    }
    setEditingTurnIdx(idx);
    setDraftTurn(clone);
    const currentReplyIdx = activeReplyMap[idx] ?? 0;
    const maxReply = Math.max(0, (clone.replies?.length ?? 1) - 1);
    setDraftReplyIdx(Math.min(currentReplyIdx, maxReply));
  };

  const cancelEditTurn = () => {
    setEditingTurnIdx(null);
    setDraftTurn(null);
  };

  const saveEditTurn = () => {
    if (!canEdit || editingTurnIdx === null || !draftTurn) return;
    const nextTurns = turns.map((t, i) => (i === editingTurnIdx ? draftTurn : t));
    const nextWordCount = countTurnsCharacters(nextTurns);
    onUpdateLog({
      ...log,
      turns: nextTurns,
      chapterCode: `${nextTurns.length}T`,
      wordCount: nextWordCount,
      updatedAt: new Date().toISOString(),
    });
    const savedIdx = editingTurnIdx;
    setEditingTurnIdx(null);
    setDraftTurn(null);
    setTurnSavedBadge(savedIdx);
    setTimeout(() => setTurnSavedBadge(null), 1800);
  };

  const handleUploadTurnImages = async (target: 'user' | 'reply', files: File[]) => {
    if (!draftTurn || files.length === 0) return;
    setUploading(true);
    try {
      const added: TurnImage[] = [];
      for (const f of files) {
        const uploaded = await storageAdapter.uploadImage(f, { maxDimension: 2000 });
        added.push({ assetId: uploaded.assetId, alt: f.name });
      }
      setDraftTurn((prev) => {
        if (!prev) return prev;
        if (target === 'user') {
          const prevUser = prev.user ?? { content: '', images: [] };
          const prevImgs = Array.isArray(prevUser.images) ? prevUser.images : [];
          return { ...prev, user: { ...prevUser, images: [...prevImgs, ...added] } };
        }
        const prevReplies = Array.isArray(prev.replies) ? [...prev.replies] : [];
        if (!prevReplies[draftReplyIdx]) {
          prevReplies[draftReplyIdx] = { content: '', images: [] };
        }
        const prevImgs = Array.isArray(prevReplies[draftReplyIdx].images)
          ? prevReplies[draftReplyIdx].images!
          : [];
        prevReplies[draftReplyIdx] = {
          ...prevReplies[draftReplyIdx],
          images: [...prevImgs, ...added],
        };
        return { ...prev, replies: prevReplies };
      });
    } catch (err) {
      onNotifyError(err instanceof Error ? err.message : '이미지 업로드에 실패했습니다.');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveNote = () => {
    if (!canEdit) return;
    onUpdateLog({
      ...log,
      userNote: draftNote,
      updatedAt: new Date().toISOString(),
    });
    setNoteDirty(false);
    setNoteSavedBadge(true);
    setTimeout(() => setNoteSavedBadge(false), 1800);
  };

  useEffect(() => {
    if (!saveActionRef) return;
    saveActionRef.current = () => {
      let nextLog: SeriesLog = log;
      let changed = false;
      if (editingTurnIdx !== null && draftTurn) {
        const nextTurns = turns.map((t, i) => (i === editingTurnIdx ? draftTurn : t));
        nextLog = {
          ...nextLog,
          turns: nextTurns,
          chapterCode: `${nextTurns.length}T`,
          wordCount: countTurnsCharacters(nextTurns),
          updatedAt: new Date().toISOString(),
        };
        setEditingTurnIdx(null);
        setDraftTurn(null);
        changed = true;
      }
      if (noteDirty) {
        nextLog = {
          ...nextLog,
          userNote: draftNote,
          updatedAt: new Date().toISOString(),
        };
        setNoteDirty(false);
        changed = true;
      }
      if (changed) {
        onUpdateLog(nextLog);
      }
      return true;
    };
    return () => {
      saveActionRef.current = null;
    };
  }, [saveActionRef, editingTurnIdx, draftTurn, noteDirty, draftNote, turns, log, onUpdateLog]);

  const getReplyIndex = (turnIdx: number, count: number): number => {
    if (count <= 0) return 0;
    const saved = activeReplyMap[turnIdx] ?? 0;
    return Math.min(Math.max(0, saved), count - 1);
  };

  const setReplyIndex = (turnIdx: number, nextIdx: number) => {
    setActiveReplyMap((prev) => ({ ...prev, [turnIdx]: nextIdx }));
  };

  return (
    <div className="space-y-6">
      {/* Header Metadata Summary */}
      <header className="space-y-3 border-b border-[#F5F5EF]/15 pb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
            <span className="px-2 py-0.5 bg-[#4680FF] text-[#F5F5F2] font-bold">
              총 {totalTurns}턴
            </span>
            <span className="text-[#F5F5EF]/75">{totalChars.toLocaleString()}자</span>
            {log.createdAt && (
              <>
                <span className="text-[#F5F5EF]/35">·</span>
                <span className="text-[#F5F5EF]/70">{log.createdAt.slice(0, 10)}</span>
              </>
            )}
            {log.author && (
              <>
                <span className="text-[#F5F5EF]/35">·</span>
                <span className="text-[#F5F5EF]/80">{log.author}</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => exportSingleLogJson(log, defaultVolume)}
            className="lbl hover:bg-[#4680FF] hover:border-[#4680FF] hover:text-[#F5F5F2] cursor-pointer py-1 px-2.5"
            title="원본 필드를 모두 유지해 JSON으로 내보내기"
          >
            <Download className="w-3 h-3" />
            <span>원본 JSON</span>
          </button>
        </div>

        <h1 className="font-editorial text-3xl sm:text-4xl font-medium leading-tight text-balance">
          {log.title || '(제목 없음)'}
        </h1>
        {(log.subtitle || log.summary) && (
          <p className="font-editorial italic text-base text-[var(--muted)]">
            {log.subtitle || log.summary}
          </p>
        )}
        {Array.isArray(log.tags) && log.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {log.tags.map((tag) => (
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

      {/* Sub-Tabs: 본문 / 기억 / 노트 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'turns'}
            onClick={() => setTab('turns')}
            className={`lbl cursor-pointer py-1.5 px-3.5 transition-colors ${
              tab === 'turns'
                ? 'bg-[#4680FF] border-[#4680FF] text-[#F5F5F2] font-bold'
                : 'bg-[#0D141D] text-[#F5F5EF]/80 border-[#F5F5EF]/25 hover:border-[#4680FF]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>본문 ({totalTurns}턴)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'memories'}
            onClick={() => setTab('memories')}
            className={`lbl cursor-pointer py-1.5 px-3.5 transition-colors ${
              tab === 'memories'
                ? 'bg-[#4680FF] border-[#4680FF] text-[#F5F5F2] font-bold'
                : 'bg-[#0D141D] text-[#F5F5EF]/80 border-[#F5F5EF]/25 hover:border-[#4680FF]'
            }`}
          >
            <Brain className="w-3.5 h-3.5" />
            <span>기억 ({memories.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'note'}
            onClick={() => setTab('note')}
            className={`lbl cursor-pointer py-1.5 px-3.5 transition-colors ${
              tab === 'note'
                ? 'bg-[#4680FF] border-[#4680FF] text-[#F5F5F2] font-bold'
                : 'bg-[#0D141D] text-[#F5F5EF]/80 border-[#F5F5EF]/25 hover:border-[#4680FF]'
            }`}
          >
            <StickyNote className="w-3.5 h-3.5" />
            <span>노트</span>
          </button>
        </div>

        {/* Turn Number Jump Form */}
        {tab === 'turns' && totalTurns > 0 && (
          <form onSubmit={handleJumpToTurn} className="flex items-center gap-1.5">
            <input
              type="number"
              min={1}
              max={totalTurns}
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              placeholder={`1~${totalTurns}턴`}
              aria-label="턴 번호 이동"
              className="w-24 bg-[#0D141D] border border-[#F5F5EF]/30 focus:border-[#4680FF] px-2.5 py-1 text-xs text-[#F5F5EF] tabular-nums focus:outline-none"
            />
            <button
              type="submit"
              className="lbl bg-[#4680FF] border-[#4680FF] text-[#F5F5EF] hover:bg-[#4680FF] hover:border-[#4680FF] hover:text-[#F5F5F2] cursor-pointer py-1 px-2.5"
            >
              이동
            </button>
          </form>
        )}
      </div>

      {/* TAB: TURNS */}
      {tab === 'turns' && (
        <div className="space-y-5">
          {/* Top 10-turn pagination bar */}
          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0D141D] border border-[#F5F5EF]/15 px-3 py-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="p-1.5 text-[#F5F5EF] hover:text-[#7AA7FF] disabled:opacity-30 cursor-pointer"
                  aria-label="이전 10턴"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-bold tabular-nums text-[#F5F5EF]">
                  {pageStart + 1}–{Math.min(pageStart + TURNS_PER_PAGE, totalTurns)} / {totalTurns}턴
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages - 1}
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  className="p-1.5 text-[#F5F5EF] hover:text-[#7AA7FF] disabled:opacity-30 cursor-pointer"
                  aria-label="다음 10턴"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                {Array.from({ length: totalPages }, (_, pIdx) => {
                  const s = pIdx * TURNS_PER_PAGE + 1;
                  const e = Math.min((pIdx + 1) * TURNS_PER_PAGE, totalTurns);
                  const active = pIdx === page;
                  return (
                    <button
                      key={pIdx}
                      type="button"
                      onClick={() => setPage(pIdx)}
                      className={`px-2 py-0.5 text-[10px] font-bold tabular-nums border cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#4680FF] text-[#F5F5F2] border-[#4680FF]'
                          : 'bg-[#0A0F14] text-[#F5F5EF]/75 border-[#F5F5EF]/20 hover:border-[#F5F5EF]/60'
                      }`}
                    >
                      {s}-{e}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Turn Cards */}
          {visibleTurns.length === 0 ? (
            <div className="border border-dashed border-[#F5F5EF]/25 p-8 text-center text-xs text-[#F5F5EF]/60">
              표시할 턴이 없습니다.
            </div>
          ) : (
            <div className="space-y-6">
              {visibleTurns.map((turn, offset) => {
                const absIdx = pageStart + offset;
                const turnNo = absIdx + 1;
                const isPrologue = isPrologueTurn(turn);
                const isEditing = canEdit && editingTurnIdx === absIdx && draftTurn !== null;
                const replies = Array.isArray(turn.replies) ? turn.replies : [];
                const activeRepIdx = getReplyIndex(absIdx, replies.length);
                const activeReply = replies[activeRepIdx];

                return (
                  <article
                    key={`turn-${absIdx}`}
                    id={`turn-card-${log.id}-${absIdx}`}
                    className={`border scroll-mt-24 ${
                      isPrologue
                        ? 'border-[#4680FF]/75 bg-[#0F1B30]'
                        : 'border-[#F5F5EF]/20 bg-[#0D141D]/90'
                    }`}
                  >
                    {/* Turn Section Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[#F5F5EF]/15 bg-[#0A0F14]">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                            isPrologue
                              ? 'bg-[#4680FF] text-[#F5F5F2]'
                              : 'bg-[#F5F5EF] text-[#0A0F14]'
                          }`}
                        >
                          {isPrologue ? 'PROLOGUE' : `TURN ${turnNo}`}
                        </span>
                        <span className="font-semibold text-[#F5F5EF]">
                          {turn.label || (isPrologue ? '프롤로그' : `${turnNo}턴`)}
                        </span>
                        {turnSavedBadge === absIdx && (
                          <span className="text-[10px] font-bold text-[#7AA7FF]">저장됨</span>
                        )}
                      </div>

                      {canEdit && (!isEditing ? (
                        <button
                          type="button"
                          onClick={() => startEditTurn(absIdx)}
                          className="lbl hover:bg-[#4680FF] hover:border-[#4680FF] hover:text-[#F5F5F2] cursor-pointer py-1 px-2.5 text-[10px]"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>턴 편집</span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={cancelEditTurn}
                            className="lbl cursor-pointer py-1 px-2.5 text-[10px]"
                          >
                            <X className="w-3 h-3" />
                            <span>취소</span>
                          </button>
                          <button
                            type="button"
                            onClick={saveEditTurn}
                            className="lbl bg-[#4680FF] border-[#4680FF] text-[#F5F5F2] font-bold cursor-pointer py-1 px-3 text-[10px]"
                          >
                            <Save className="w-3 h-3" />
                            <span>턴 저장</span>
                          </button>
                        </div>
                      ))}
                    </div>

                    {isEditing && draftTurn ? (
                      <div className="p-4 space-y-5">
                        {/* Edit Label */}
                        <label className="flex flex-col gap-1 text-[10px] font-bold text-[#F5F5EF]/70">
                          <span>구간 제목 (label)</span>
                          <input
                            type="text"
                            value={draftTurn.label ?? ''}
                            onChange={(e) =>
                              setDraftTurn((prev) =>
                                prev ? { ...prev, label: e.target.value } : prev
                              )
                            }
                            className="bg-[#0A0F14] border border-[#F5F5EF]/25 focus:border-[#4680FF] px-3 py-1.5 text-xs text-[#F5F5EF] focus:outline-none"
                          />
                        </label>

                        {/* Edit User Message */}
                        <div
                          className="border-l-2 border-[#4680FF] pl-3.5 space-y-2"
                          onPaste={(e) => {
                            const files = extractAssetIdsFromFileOrEvent(e.clipboardData);
                            if (files.length > 0) {
                              e.preventDefault();
                              handleUploadTurnImages('user', files);
                            }
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-[#8FD3FF]">
                              내 대사 (user)
                            </span>
                            <div className="flex items-center gap-1.5">
                              {draftTurn.user ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={uploading}
                                    onClick={() => userImgInputRef.current?.click()}
                                    className="lbl cursor-pointer py-0.5 px-2 text-[10px]"
                                  >
                                    <ImagePlus className="w-3 h-3" />
                                    <span>이미지</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDraftTurn((prev) => (prev ? { ...prev, user: null } : prev))
                                    }
                                    className="text-[10px] text-[#FCA5A5] hover:underline cursor-pointer"
                                  >
                                    null로 비우기
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraftTurn((prev) =>
                                      prev ? { ...prev, user: { content: '', images: [] } } : prev
                                    )
                                  }
                                  className="lbl lbl-cobalt cursor-pointer py-0.5 px-2 text-[10px]"
                                >
                                  <Plus className="w-3 h-3" />
                                  <span>내 대사 추가</span>
                                </button>
                              )}
                            </div>
                          </div>

                          <input
                            ref={userImgInputRef}
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              const files = Array.from(e.target.files ?? []);
                              if (files.length > 0) handleUploadTurnImages('user', files);
                              e.target.value = '';
                            }}
                          />

                          {draftTurn.user ? (
                            <>
                              <textarea
                                rows={4}
                                value={draftTurn.user.content ?? ''}
                                onChange={(e) =>
                                  setDraftTurn((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          user: { ...(prev.user ?? {}), content: e.target.value },
                                        }
                                      : prev
                                  )
                                }
                                placeholder="내 대사를 입력하세요 (마크다운 지원, Ctrl+V 이미지 붙여넣기 가능)"
                                className="w-full bg-[#0A0F14] border border-[#F5F5EF]/25 focus:border-[#4680FF] p-3 text-xs leading-relaxed text-[#F5F5EF] font-mono focus:outline-none"
                              />
                              <TurnImagesList
                                images={draftTurn.user.images}
                                editable
                                onRemove={(imgIdx) =>
                                  setDraftTurn((prev) => {
                                    if (!prev?.user) return prev;
                                    const nextImgs = (prev.user.images ?? []).filter(
                                      (_, i) => i !== imgIdx
                                    );
                                    return { ...prev, user: { ...prev.user, images: nextImgs } };
                                  })
                                }
                              />
                            </>
                          ) : (
                            <p className="text-[11px] text-[#F5F5EF]/45 italic">
                              이 턴에는 내 대사가 없습니다 (user: null).
                            </p>
                          )}
                        </div>

                        {/* Edit Replies */}
                        <div
                          className="border-l-2 border-[#4680FF] pl-3.5 space-y-2"
                          onPaste={(e) => {
                            const files = extractAssetIdsFromFileOrEvent(e.clipboardData);
                            if (files.length > 0) {
                              e.preventDefault();
                              handleUploadTurnImages('reply', files);
                            }
                          }}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-bold text-[#7AA7FF]">
                                답변 (replies)
                              </span>
                              {(draftTurn.replies?.length ?? 0) > 0 && (
                                <div className="flex items-center gap-1">
                                  {(draftTurn.replies ?? []).map((_, rIdx) => (
                                    <button
                                      key={rIdx}
                                      type="button"
                                      onClick={() => setDraftReplyIdx(rIdx)}
                                      className={`px-2 py-0.5 text-[10px] font-bold tabular-nums border cursor-pointer ${
                                        rIdx === draftReplyIdx
                                          ? 'bg-[#4680FF] text-[#F5F5F2] border-[#4680FF]'
                                          : 'bg-[#0A0F14] text-[#F5F5EF]/70 border-[#F5F5EF]/25'
                                      }`}
                                    >
                                      #{rIdx + 1}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={uploading}
                                onClick={() => replyImgInputRef.current?.click()}
                                className="lbl cursor-pointer py-0.5 px-2 text-[10px]"
                              >
                                <ImagePlus className="w-3 h-3" />
                                <span>이미지</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDraftTurn((prev) => {
                                    if (!prev) return prev;
                                    const nextReplies: TurnReply[] = [
                                      ...(prev.replies ?? []),
                                      { content: '', images: [] },
                                    ];
                                    setDraftReplyIdx(nextReplies.length - 1);
                                    return { ...prev, replies: nextReplies };
                                  });
                                }}
                                className="lbl lbl-cobalt cursor-pointer py-0.5 px-2 text-[10px]"
                              >
                                <Plus className="w-3 h-3" />
                                <span>답변 추가</span>
                              </button>
                              {(draftTurn.replies?.length ?? 0) > 1 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDraftTurn((prev) => {
                                      if (!prev) return prev;
                                      const nextReplies = (prev.replies ?? []).filter(
                                        (_, i) => i !== draftReplyIdx
                                      );
                                      setDraftReplyIdx(Math.max(0, draftReplyIdx - 1));
                                      return { ...prev, replies: nextReplies };
                                    });
                                  }}
                                  className="text-[10px] text-[#FCA5A5] hover:underline cursor-pointer"
                                >
                                  삭제
                                </button>
                              )}
                            </div>
                          </div>

                          <input
                            ref={replyImgInputRef}
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              const files = Array.from(e.target.files ?? []);
                              if (files.length > 0) handleUploadTurnImages('reply', files);
                              e.target.value = '';
                            }}
                          />

                          {(draftTurn.replies ?? []).length > 0 ? (
                            <>
                              <textarea
                                rows={8}
                                value={draftTurn.replies?.[draftReplyIdx]?.content ?? ''}
                                onChange={(e) =>
                                  setDraftTurn((prev) => {
                                    if (!prev) return prev;
                                    const nextReplies = [...(prev.replies ?? [])];
                                    nextReplies[draftReplyIdx] = {
                                      ...(nextReplies[draftReplyIdx] ?? {}),
                                      content: e.target.value,
                                    };
                                    return { ...prev, replies: nextReplies };
                                  })
                                }
                                placeholder="답변 본문을 입력하세요 (마크다운 지원, Ctrl+V 이미지 붙여넣기 가능)"
                                className="w-full bg-[#0A0F14] border border-[#F5F5EF]/25 focus:border-[#4680FF] p-3 text-xs leading-relaxed text-[#F5F5EF] font-mono focus:outline-none"
                              />
                              <TurnImagesList
                                images={draftTurn.replies?.[draftReplyIdx]?.images}
                                editable
                                onRemove={(imgIdx) =>
                                  setDraftTurn((prev) => {
                                    if (!prev) return prev;
                                    const nextReplies = [...(prev.replies ?? [])];
                                    const cur = nextReplies[draftReplyIdx];
                                    if (!cur) return prev;
                                    nextReplies[draftReplyIdx] = {
                                      ...cur,
                                      images: (cur.images ?? []).filter((_, i) => i !== imgIdx),
                                    };
                                    return { ...prev, replies: nextReplies };
                                  })
                                }
                              />
                            </>
                          ) : (
                            <p className="text-[11px] text-[#F5F5EF]/45 italic">
                              등록된 답변이 없습니다. 상단 &lsquo;답변 추가&rsquo; 버튼으로 추가할 수 있습니다.
                            </p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 sm:p-5 space-y-5">
                        {/* 내 대사 (User) — optional, null-safe */}
                        {turn.user &&
                          ((typeof turn.user.content === 'string' && turn.user.content.trim()) ||
                            (Array.isArray(turn.user.images) && turn.user.images.length > 0)) && (
                            <section className="border-l-[3px] border-[#4680FF] bg-[#0F1B2E] px-4 py-3.5">
                              <div className="text-[10px] font-bold tracking-[0.08em] uppercase text-[#8FD3FF] mb-2">
                                나 · USER
                              </div>
                              {typeof turn.user.content === 'string' && turn.user.content && (
                                <MarkdownSafeRenderer text={turn.user.content} />
                              )}
                              <TurnImagesList images={turn.user.images} />
                            </section>
                          )}

                        {/* 답변 (Replies) — with switcher if multiple */}
                        {replies.length > 0 && activeReply && (
                          <section className="border-l-[3px] border-[#4680FF] bg-[#0A0F14] px-4 py-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                              <span className="text-[10px] font-bold tracking-[0.08em] uppercase text-[#7AA7FF]">
                                답변 · REPLY
                              </span>

                              {replies.length > 1 && (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={activeRepIdx === 0}
                                    onClick={() => setReplyIndex(absIdx, activeRepIdx - 1)}
                                    className="p-1 border border-[#F5F5EF]/25 text-[#F5F5EF] hover:border-[#4680FF] disabled:opacity-30 cursor-pointer"
                                    aria-label="이전 답변"
                                  >
                                    <ArrowLeft className="w-3 h-3" />
                                  </button>
                                  <span className="px-2 text-[10px] font-bold tabular-nums text-[#F5F5EF]">
                                    {activeRepIdx + 1} / {replies.length}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={activeRepIdx >= replies.length - 1}
                                    onClick={() => setReplyIndex(absIdx, activeRepIdx + 1)}
                                    className="p-1 border border-[#F5F5EF]/25 text-[#F5F5EF] hover:border-[#4680FF] disabled:opacity-30 cursor-pointer"
                                    aria-label="다음 답변"
                                  >
                                    <ArrowRight className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </div>

                            {typeof activeReply.content === 'string' && activeReply.content && (
                              <MarkdownSafeRenderer text={activeReply.content} />
                            )}
                            <TurnImagesList images={activeReply.images} />
                          </section>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {/* Bottom 10-turn pagination bar */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between gap-2 bg-[#0D141D] border border-[#F5F5EF]/15 px-3 py-2.5">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => {
                  setPage((p) => Math.max(0, p - 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="lbl cursor-pointer py-1 px-3 disabled:opacity-30"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>이전 10턴</span>
              </button>
              <span className="text-xs font-bold tabular-nums text-[#F5F5EF]">
                {pageStart + 1}–{Math.min(pageStart + TURNS_PER_PAGE, totalTurns)} / {totalTurns}턴
              </span>
              <button
                type="button"
                disabled={page >= totalPages - 1}
                onClick={() => {
                  setPage((p) => Math.min(totalPages - 1, p + 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="lbl cursor-pointer py-1 px-3 disabled:opacity-30"
              >
                <span>다음 10턴</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB: MEMORIES */}
      {tab === 'memories' && (
        <div className="space-y-3">
          {memories.length === 0 ? (
            <div className="border border-dashed border-[#F5F5EF]/25 p-8 text-center text-xs text-[#F5F5EF]/60">
              저장된 기억 항목이 없습니다.
            </div>
          ) : (
            memories.map((mem, idx) => (
              <div
                key={`mem-${idx}`}
                className="border border-[#F5F5EF]/20 bg-[#0D141D] p-4 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 bg-[#4680FF] text-[#F5F5EF] text-[10px] font-bold tabular-nums">
                    #{idx + 1}
                  </span>
                  <h3 className="font-editorial text-lg font-medium text-[#F5F5EF]">
                    {mem.title || `기억 ${idx + 1}`}
                  </h3>
                </div>
                {mem.summary && (
                  <MarkdownSafeRenderer
                    text={mem.summary}
                    className="text-xs leading-relaxed text-[#DCE7F7]/90"
                  />
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: USER NOTE */}
      {tab === 'note' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#F5F5EF]">작품 노트 (userNote)</span>
            {canEdit && (
              <div className="flex items-center gap-2">
                {noteSavedBadge && (
                  <span className="text-[11px] font-bold text-[#7AA7FF]">저장됨</span>
                )}
                <button
                  type="button"
                  disabled={!noteDirty}
                  onClick={handleSaveNote}
                  className="lbl bg-[#4680FF] border-[#4680FF] text-[#F5F5F2] font-bold cursor-pointer py-1 px-3 disabled:opacity-40"
                >
                  <Save className="w-3 h-3" />
                  <span>노트 저장</span>
                </button>
              </div>
            )}
          </div>

          {canEdit ? (
            <>
              <textarea
                rows={12}
                value={draftNote}
                onChange={(e) => {
                  setDraftNote(e.target.value);
                  setNoteDirty(e.target.value !== (log.userNote ?? ''));
                }}
                placeholder="작품에 관한 메모나 userNote 내용을 입력하세요."
                className="w-full bg-[#0D141D] border border-[#F5F5EF]/25 focus:border-[#4680FF] p-4 text-sm leading-relaxed text-[#F5F5EF] whitespace-pre-wrap focus:outline-none"
              />

              {draftNote.trim() && (
                <div className="border border-[#F5F5EF]/15 bg-[#0A0F14] p-4 space-y-2">
                  <span className="text-[10px] font-bold tracking-wider uppercase text-[#F5F5EF]/50">
                    미리보기
                  </span>
                  <MarkdownSafeRenderer text={draftNote} />
                </div>
              )}
            </>
          ) : (log.userNote ?? '').trim() ? (
            <div className="border border-[#F5F5EF]/15 bg-[#0D141D] p-5">
              <MarkdownSafeRenderer text={log.userNote ?? ''} />
            </div>
          ) : (
            <div className="border border-dashed border-[#F5F5EF]/25 p-8 text-center text-xs text-[#F5F5EF]/60">
              저장된 노트가 없습니다.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
