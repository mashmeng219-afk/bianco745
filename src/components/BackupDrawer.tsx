import React, { useRef, useState } from 'react';
import { Download, RotateCcw, Upload, X } from 'lucide-react';
import { ArchiveState } from '../types';
import { INITIAL_ARCHIVE_STATE } from '../modules/seedData';
import {
  exportFullArchiveBundle,
  importFullArchiveBundle,
} from '../modules/storage';
import { ImageSlot } from './ImageSlot';

interface BackupDrawerProps {
  state: ArchiveState;
  onClose: () => void;
  onUpdateWallpaper: (wallpaper: ArchiveState['meta']['wallpaper']) => void;
  onUpdateScrim: (scrim: number) => void;
  onRestoreState: (nextState: ArchiveState) => void;
  onResetDemo: () => void;
}

export const BackupDrawer: React.FC<BackupDrawerProps> = ({
  state,
  onClose,
  onUpdateWallpaper,
  onUpdateScrim,
  onRestoreState,
  onResetDemo,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const handleExport = async () => {
    setBusy(true);
    setStatus(null);
    try {
      await exportFullArchiveBundle(state);
      setStatus({ kind: 'ok', text: '전체 아카이브 백업 파일(.json)이 다운로드되었습니다.' });
    } catch (err) {
      setStatus({
        kind: 'error',
        text: err instanceof Error ? `백업 실패: ${err.message}` : '백업 파일 생성 중 오류가 발생했습니다.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleImport = async (file: File) => {
    setBusy(true);
    setStatus(null);
    try {
      const { state: restored, assetCount } = await importFullArchiveBundle(
        file,
        INITIAL_ARCHIVE_STATE
      );
      onRestoreState(restored);
      setStatus({
        kind: 'ok',
        text: `복원 완료 — 작품 ${restored.series.length}권 · 이미지 ${assetCount}건`,
      });
    } catch (err) {
      setStatus({
        kind: 'error',
        text: err instanceof Error ? err.message : '복원 중 오류가 발생했습니다.',
      });
    } finally {
      setBusy(false);
    }
  };

  const totalLogs = state.series.reduce((sum, s) => sum + s.logs.length, 0);

  return (
    <div
      className="fixed inset-0 z-[80] bg-[#02050E]/74 backdrop-blur-sm flex justify-end"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full marine-glass-deep p-6 overflow-y-auto flex flex-col gap-6 anim-clip-left"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4">
          <div>
            <span className="lbl lbl-muted mb-1">BACKUP · WALLPAPER</span>
            <h2 className="font-editorial text-2xl font-medium">배경 및 데이터 백업</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="lbl cursor-pointer rounded-full bg-white/[0.08] backdrop-blur-[12px] hover:bg-white/[0.18] transition-colors"
            aria-label="닫기"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Custom Background Wallpaper Slot */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider uppercase">
              배경 이미지 (Wallpaper)
            </span>
            {state.meta.wallpaper?.assetId && (
              <button
                type="button"
                onClick={() => onUpdateWallpaper(undefined)}
                className="text-[11px] text-[var(--muted)] hover:text-[#991B1B] cursor-pointer"
              >
                배경 지우기
              </button>
            )}
          </div>
          <ImageSlot
            value={state.meta.wallpaper}
            alt="아카이브 커스텀 배경"
            emptyLabel="배경 업로드 · 드래그 · Ctrl+V"
            onChange={onUpdateWallpaper}
            className="w-full aspect-[16/9] rounded-xl overflow-hidden bg-white/[0.05]"
            maxDimension={2400}
          />
          <label className="flex flex-col gap-1 text-xs">
            <span className="flex items-center justify-between text-[var(--muted)]">
              <span>페이퍼 스크림 농도 (가독성 유지)</span>
              <span className="tabular-nums font-medium text-[var(--ink)]">
                {Math.round(state.meta.wallpaperScrim * 100)}%
              </span>
            </span>
            <input
              type="range"
              min="0.45"
              max="0.94"
              step="0.02"
              value={state.meta.wallpaperScrim}
              onChange={(e) => onUpdateScrim(parseFloat(e.target.value))}
              className="accent-[var(--cobalt)]"
            />
          </label>
        </div>

        {/* Full Archive Summary */}
        <div className="rounded-xl bg-white/[0.06] py-4 grid grid-cols-3 gap-2 text-center">
          <div>
            <p className="font-editorial text-2xl font-medium tabular-nums">
              {state.series.length}
            </p>
            <p className="text-[11px] text-[var(--muted)]">작품</p>
          </div>
          <div>
            <p className="font-editorial text-2xl font-medium tabular-nums">{totalLogs}</p>
            <p className="text-[11px] text-[var(--muted)]">로그</p>
          </div>
          <div>
            <p className="font-editorial text-2xl font-medium tabular-nums">
              {state.profiles.length}
            </p>
            <p className="text-[11px] text-[var(--muted)]">인물</p>
          </div>
        </div>

        {/* Backup Export / Restore Actions */}
        <div className="space-y-3">
          <span className="text-xs font-semibold tracking-wider uppercase block">
            전체 백업 및 복원
          </span>
          <p className="text-xs text-[var(--muted)] leading-relaxed">
            모든 작품 메타데이터, HTML 로그, 인물 도시에, 그리고 IndexedDB에 저장된 이미지 파일을 하나의 JSON 번들로 내려받거나 복원합니다.
          </p>

          <button
            type="button"
            disabled={busy}
            onClick={handleExport}
            className="w-full lbl lbl-cobalt justify-center py-2.5 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>전체 백업 내보내기 (.json)</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className="w-full lbl justify-center py-2.5 cursor-pointer hover:bg-[var(--ink)] hover:text-[var(--paper)] transition-colors disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>백업 파일에서 복원하기</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImport(f);
              e.target.value = '';
            }}
          />

          {status && (
            <p
              className={`text-xs border px-3 py-2 ${
                status.kind === 'error'
                  ? 'border-[#F87171] bg-[#2A1014] text-[#FEE2E2]'
                  : 'border-[#4680FF] bg-[#4680FF]/15 text-[#7AA7FF]'
              }`}
            >
              {status.text}
            </p>
          )}
        </div>

        <div className="mt-auto pt-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              onResetDemo();
              setStatus({ kind: 'ok', text: '기본 예시 아카이브 데이터로 초기화되었습니다.' });
            }}
            className="inline-flex items-center gap-1.5 text-[11px] text-[var(--muted)] hover:text-[#991B1B] cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            초기 예시로 되돌리기
          </button>
        </div>
      </div>
    </div>
  );
};
