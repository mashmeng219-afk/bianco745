import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileJson, Upload, X } from 'lucide-react';
import { DuplicateStrategy, LogImportIssue, SeriesLog } from '../types';
import { parseAndValidateLogsJson } from '../modules/storage';

interface LogJsonImportModalProps {
  existingLogs: SeriesLog[];
  defaultVolume: number;
  initialFile?: File | null;
  onClose: () => void;
  onConfirmImport: (
    incoming: SeriesLog[],
    strategy: DuplicateStrategy,
    options?: { applySeriesMeta?: boolean }
  ) => void;
}

const STRATEGY_OPTIONS: Array<{
  value: DuplicateStrategy;
  label: string;
  desc: string;
}> = [
  { value: 'overwrite', label: '덮어쓰기', desc: '같은 id가 있으면 새 내용으로 교체' },
  { value: 'skip', label: '건너뛰기', desc: '같은 id가 있으면 기존 로그 유지' },
  { value: 'keep-both', label: '둘 다 보관', desc: '새 id를 부여해 함께 저장' },
];

export const LogJsonImportModal: React.FC<LogJsonImportModalProps> = ({
  existingLogs,
  defaultVolume,
  initialFile,
  onClose,
  onConfirmImport,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsedLogs, setParsedLogs] = useState<SeriesLog[]>([]);
  const [issues, setIssues] = useState<LogImportIssue[]>([]);
  const [strategy, setStrategy] = useState<DuplicateStrategy>('keep-both');
  const [applySeriesMeta, setApplySeriesMeta] = useState(true);

  const existingIds = useMemo(() => new Set(existingLogs.map((l) => l.id)), [existingLogs]);

  const hasTurnBasedMeta = useMemo(
    () =>
      parsedLogs.some(
        (l) =>
          Array.isArray(l.turns) &&
          (l.title || l.subtitle || l.author || l.cover?.imageUrl || (l.tags?.length ?? 0) > 0)
      ),
    [parsedLogs]
  );

  const duplicateCount = useMemo(
    () => parsedLogs.filter((l) => existingIds.has(l.id)).length,
    [parsedLogs, existingIds]
  );

  const readJsonFile = async (file: File) => {
    setFileName(file.name);
    try {
      const text = await file.text();
      const result = parseAndValidateLogsJson(text, defaultVolume);
      setParsedLogs(result.logs);
      setIssues(result.errors);
    } catch {
      setParsedLogs([]);
      setIssues([
        {
          index: 0,
          field: '파일',
          message: '파일을 읽는 중 오류가 발생했습니다.',
        },
      ]);
    }
  };

  useEffect(() => {
    if (initialFile) {
      readJsonFile(initialFile);
    }
  }, [initialFile]);

  const canApply = parsedLogs.length > 0;

  return (
    <div
      className="fixed inset-0 z-[90] bg-[#0A0F14]/88 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="JSON 로그 가져오기"
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] bg-[#0A0F14] border border-[#F5F5EF]/30 text-[#F5F5EF] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#F5F5EF]/15">
          <div className="flex items-center gap-2.5">
            <FileJson className="w-4 h-4 text-[#7AA7FF]" />
            <div>
              <h3 className="font-editorial text-lg leading-tight">JSON 로그 가져오기</h3>
              <p className="text-[11px] text-[#F5F5EF]/60 mt-0.5">
                단일 객체, 배열, 또는 {'{ "logs": [] }'} 형식을 모두 지원합니다.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="lbl rounded-full bg-[#F5F5EF] text-[#0A0F14] border-[#F5F5EF] hover:bg-[#4680FF] hover:border-[#4680FF] hover:text-[#F5F5F2] cursor-pointer px-3 py-1 transition-colors"
            aria-label="닫기"
          >
            <X className="w-3.5 h-3.5" />
            <span>닫기</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {/* File Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const file = Array.from(e.dataTransfer.files).find(
                (f) => f.name.toLowerCase().endsWith('.json') || f.type === 'application/json'
              );
              if (file) {
                readJsonFile(file);
              } else {
                setParsedLogs([]);
                setIssues([
                  {
                    index: 0,
                    field: '파일',
                    message: '.json 파일만 가져올 수 있습니다.',
                  },
                ]);
              }
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`border border-dashed px-5 py-7 text-center cursor-pointer transition-colors ${
              dragActive
                ? 'border-[#4680FF] bg-[#4680FF]/12'
                : 'border-[#F5F5EF]/35 hover:border-[#4680FF] bg-[#0F1824]'
            }`}
          >
            <Upload className="w-5 h-5 mx-auto mb-2 text-[#7AA7FF]" />
            <p className="text-xs font-semibold text-[#F5F5EF]">
              {fileName ? `선택된 파일: ${fileName}` : '.json 파일을 선택하거나 여기로 드래그하세요'}
            </p>
            <p className="text-[11px] text-[#F5F5EF]/55 mt-1">
              기존 형식({'{ "logs": [...] }'}, 배열, 단일 객체) 및 턴 기반 형식(turns[], memories[], userNote, cover) 모두 지원합니다.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) readJsonFile(file);
                e.target.value = '';
              }}
            />
          </div>

          {/* Validation Errors */}
          {issues.length > 0 && (
            <div className="border border-[#F87171]/60 bg-[#2A1014] p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#FCA5A5]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>형식 오류 {issues.length}건이 발견되었습니다</span>
              </div>
              <ul className="space-y-1 text-[11px] text-[#FEE2E2] max-h-36 overflow-y-auto pl-1">
                {issues.map((issue, idx) => (
                  <li key={`${issue.index}-${issue.field ?? ''}-${idx}`}>
                    {issue.index > 0 ? `항목 #${issue.index}` : '전체'}
                    {issue.field ? ` (${issue.field})` : ''}: {issue.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Duplicate Conflict Resolution */}
          {parsedLogs.length > 0 && duplicateCount > 0 && (
            <div className="border border-[#3F6FC4] bg-[#0D1A2E] p-3.5 space-y-2.5">
              <p className="text-xs font-semibold text-[#F5F5EF]">
                기존 로그와 ID가 겹치는 항목이 <span className="text-[#7AA7FF] tabular-nums">{duplicateCount}건</span> 있습니다. 처리 방식을 선택하세요.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {STRATEGY_OPTIONS.map((opt) => {
                  const active = strategy === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setStrategy(opt.value)}
                      className={`text-left px-3 py-2 border cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#4680FF] text-[#F5F5F2] border-[#4680FF]'
                          : 'bg-[#0A0F14] text-[#F5F5EF] border-[#F5F5EF]/25 hover:border-[#4680FF]'
                      }`}
                    >
                      <span className="block text-xs font-bold">{opt.label}</span>
                      <span
                        className={`block text-[10px] mt-0.5 ${
                          active ? 'text-[#0A0F14]/80' : 'text-[#F5F5EF]/60'
                        }`}
                      >
                        {opt.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Preview Before Saving */}
          {parsedLogs.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#7AA7FF]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  저장 전 미리보기 ({parsedLogs.length}건)
                </span>
                <span className="text-[11px] text-[#F5F5EF]/60">
                  신규 {parsedLogs.length - duplicateCount}건 · 중복 {duplicateCount}건
                </span>
              </div>
              {hasTurnBasedMeta && (
                <label className="flex items-center gap-2 text-xs text-[#F5F5EF] bg-[#0D1A2E] border border-[#3F6FC4]/50 px-3 py-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={applySeriesMeta}
                    onChange={(e) => setApplySeriesMeta(e.target.checked)}
                    className="accent-[#4680FF]"
                  />
                  <span>작품 정보(제목·부제·작가·태그·표지)도 현재 작품에 함께 반영하기</span>
                </label>
              )}
              <div className="border border-[#F5F5EF]/15 divide-y divide-[#F5F5EF]/10 max-h-60 overflow-y-auto bg-[#0D141D]">
                {parsedLogs.map((log, i) => {
                  const isDup = existingIds.has(log.id);
                  const isTurnLog = Array.isArray(log.turns);
                  return (
                    <div key={`${log.id}-${i}`} className="px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#F5F5EF]/65 tabular-nums">
                          <span className="font-bold text-[#F5F5EF]">
                            {isTurnLog
                              ? `${log.turns!.length}턴`
                              : `VOL. ${String(log.volume ?? defaultVolume).padStart(2, '0')}`}
                          </span>
                          <span>{log.date || '날짜 없음'}</span>
                          <span className="text-[#7AA7FF] font-semibold">
                            {log.wordCount.toLocaleString()}자
                          </span>
                          {log.author && <span>· {log.author}</span>}
                        </div>
                        <p className="font-editorial text-sm text-[#F5F5EF] truncate mt-0.5">
                          {log.title || '(제목 없음)'}
                        </p>
                        {isTurnLog ? (
                          <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] text-[#F5F5EF]/55">
                            <span>기억 {log.memories?.length ?? 0}개</span>
                            <span>·</span>
                            <span>노트 {log.userNote ? '있음' : '없음'}</span>
                            <span>·</span>
                            <span>표지 {log.cover?.imageUrl ? '있음' : '없음'}</span>
                            <span>·</span>
                            <span>태그 {log.tags?.length ?? 0}개</span>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] text-[#F5F5EF]/55">
                            <span>태그 {log.tags?.length ?? 0}개</span>
                            <span>·</span>
                            <span>이미지 {log.images?.length ?? 0}장</span>
                          </div>
                        )}
                      </div>
                      <span
                        className={`shrink-0 px-2 py-0.5 text-[10px] font-bold rounded-full ${
                          isDup
                            ? 'bg-[#3F6FC4] text-[#F5F5EF]'
                            : 'bg-[#4680FF] text-[#F5F5F2]'
                        }`}
                      >
                        {isDup ? '중복' : '신규'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#F5F5EF]/15 flex items-center justify-end gap-2 bg-[#0A0F14]">
          <button
            type="button"
            onClick={onClose}
            className="lbl cursor-pointer px-4 py-1.5"
          >
            취소
          </button>
          <button
            type="button"
            disabled={!canApply}
            onClick={() => {
              onConfirmImport(parsedLogs, strategy, { applySeriesMeta });
              onClose();
            }}
            className="lbl bg-[#4680FF] border-[#4680FF] text-[#F5F5F2] font-bold cursor-pointer px-5 py-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            저장 및 가져오기 ({parsedLogs.length}건)
          </button>
        </div>
      </div>
    </div>
  );
};
