import React, { useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import { SeriesVolume } from '../types';
import { stripHtmlToText } from '../modules/storage';

interface SearchResult {
  series: SeriesVolume;
  seriesIndex: number;
  matchKind: string;
  snippet: string;
  logId?: string;
}

interface SearchBarProps {
  series: SeriesVolume[];
  onJumpSeries: (index: number) => void;
  onOpenSeries: (index: number, logId?: string) => void;
  variant?: 'dark' | 'light' | 'slate';
}

export const SearchBar: React.FC<SearchBarProps> = ({
  series,
  onJumpSeries,
  onOpenSeries,
  variant = 'dark',
}) => {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const isSlate = variant === 'slate';
  const isLight = variant === 'light';

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const hits: SearchResult[] = [];

    series.forEach((s, seriesIndex) => {
      const titleMatch =
        s.title.toLowerCase().includes(q) || s.subtitle.toLowerCase().includes(q);
      const authorMatch = s.author.toLowerCase().includes(q);
      const charMatch = s.characters.find((c) => c.toLowerCase().includes(q));
      const pairMatch = s.pairings.find((p) => p.toLowerCase().includes(q));
      const tagMatch = s.tags.find((t) => t.toLowerCase().includes(q));

      if (titleMatch || authorMatch || charMatch || pairMatch || tagMatch) {
        const matchKind = titleMatch
          ? '작품명'
          : authorMatch
            ? '작가'
            : pairMatch
              ? `페어링 · ${pairMatch}`
              : charMatch
                ? `인물 · ${charMatch}`
                : `태그 · ${tagMatch}`;
        hits.push({
          series: s,
          seriesIndex,
          matchKind,
          snippet: s.synopsis,
        });
      }

      // Search inside log titles & content snippets
      s.logs.forEach((log) => {
        const plain = stripHtmlToText(log.html);
        const idx = plain.toLowerCase().indexOf(q);
        const titleHit = log.title.toLowerCase().includes(q);
        if (titleHit || idx >= 0) {
          const start = Math.max(0, idx - 26);
          const snippet =
            idx >= 0
              ? `${start > 0 ? '…' : ''}${plain.slice(start, idx + q.length + 46)}…`
              : log.summary || plain.slice(0, 72);
          hits.push({
            series: s,
            seriesIndex,
            matchKind: `${log.chapterCode} · ${log.title}`,
            snippet,
            logId: log.id,
          });
        }
      });
    });

    return hits.slice(0, 10);
  }, [query, series]);

  const showDropdown = focused && query.trim().length > 0;

  return (
    <div className="relative w-full max-w-md">
      <div
        className={`flex items-center rounded-full px-4 py-2 gap-2.5 ${
          isSlate
            ? 'bg-[#F8F7F1]/95 border border-[#D4CFC2] shadow-[0_4px_14px_rgba(17,26,38,0.18)]'
            : isLight
              ? 'bg-white border-2 border-[#7DA3EC]'
              : 'bg-[#0A0F14]/80 border border-[#F5F5EF]'
        }`}
      >
        <Search
          className={`w-3.5 h-3.5 shrink-0 ${
            isSlate ? 'text-[#3A4F6B]' : isLight ? 'text-[#4C74C4]' : 'text-[#F5F5EF]'
          }`}
        />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 180)}
          placeholder="작품명, 작가, 인물, 페어링, 로그 검색…"
          className={`w-full bg-transparent text-xs sm:text-sm font-medium focus:outline-none ${
            isSlate
              ? 'binder-input text-[#263549] placeholder:text-[#667890]'
              : isLight
                ? 'home-retro-input text-[#254580] placeholder:text-[#6B8AC6]'
                : 'text-[#F5F5EF] placeholder:text-[#F5F5EF]/60'
          }`}
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            className={`cursor-pointer p-0.5 ${
              isSlate
                ? 'text-[#667890] hover:text-[#263549]'
                : isLight
                  ? 'text-[#6B8AC6] hover:text-[#254580]'
                  : 'text-[#F5F5EF]/75 hover:text-[#7AA7FF]'
            }`}
            aria-label="검색어 지우기"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {showDropdown && (
        <div
          className={`absolute left-0 right-0 top-full mt-2 z-50 max-h-80 overflow-y-auto anim-clip-up ${
            isSlate
              ? 'bg-[#F9F8F3] text-[#263549] rounded-xl border border-[#CFC9BA] shadow-[0_18px_40px_rgba(17,26,38,0.28)]'
              : 'marine-glass'
          }`}
        >
          {results.length === 0 ? (
            <div
              className={`px-4 py-5 text-xs text-center ${
                isSlate ? 'text-[#5C6E85]' : 'text-[var(--muted)]'
              }`}
            >
              ‘{query}’와 일치하는 작품이나 로그가 없습니다.
            </div>
          ) : (
            <ul
              className={`divide-y ${
                isSlate ? 'divide-[#DDD8CA]' : 'divide-[var(--rule-soft)]'
              }`}
            >
              {results.map((hit, idx) => (
                <li
                  key={`${hit.series.id}-${hit.logId ?? 'meta'}-${idx}`}
                  className={`px-3.5 py-2.5 transition-colors flex items-start justify-between gap-3 ${
                    isSlate ? 'hover:bg-[#EAE6DA]' : 'hover:bg-[var(--ink)]/[0.04]'
                  }`}
                >
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onJumpSeries(hit.seriesIndex);
                      setFocused(false);
                    }}
                    className="text-left flex-1 min-w-0 cursor-pointer"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-[11px] font-semibold tracking-wider ${
                          isSlate ? 'text-[#4C6585]' : 'text-[var(--cobalt)]'
                        }`}
                      >
                        {hit.series.code}
                      </span>
                      <span className="font-editorial text-sm font-medium truncate">
                        {hit.series.title}
                      </span>
                      <span
                        className={`text-[11px] ${
                          isSlate ? 'text-[#667890]' : 'text-[var(--muted)]'
                        }`}
                      >
                        · {hit.series.author}
                      </span>
                    </div>
                    <p
                      className={`text-[11px] mt-0.5 truncate ${
                        isSlate ? 'text-[#5C6E85]' : 'text-[var(--muted)]'
                      }`}
                    >
                      {hit.matchKind} — {hit.snippet}
                    </p>
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onOpenSeries(hit.seriesIndex, hit.logId);
                      setFocused(false);
                      setQuery('');
                    }}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0 mt-0.5 ${
                      isSlate
                        ? 'bg-[#3A4F6B] text-[#F8F7F1] hover:bg-[#263549]'
                        : 'lbl hover:bg-[var(--cobalt)] hover:text-[#F4F8FF] hover:border-[var(--cobalt)]'
                    }`}
                    title="상세 로그 열기"
                  >
                    열기
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
