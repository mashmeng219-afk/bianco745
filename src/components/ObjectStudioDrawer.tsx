import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BlueprintPairItem,
  StageObjectItem,
  generateObjectId,
} from '../data/pairs';
import { LineArtMode, readUploadedFileAsDataUrl } from '../utils/lineArtProcessor';
import { CatLoader } from './CatLoader';
import { useResolvedFsMedia } from '../hooks/useLazyMediaUrl';

const ObjectThumb: React.FC<{ src: string }> = ({ src }) => {
  const url = useResolvedFsMedia(src, 'thumb');
  if (!url) {
    return (
      <span
        aria-hidden="true"
        className="w-6 h-6 shrink-0 border border-black/10 skeleton-shimmer-light block"
      />
    );
  }
  return (
    <img
      src={url}
      alt=""
      loading="lazy"
      decoding="async"
      className="w-6 h-6 object-contain bg-[#F7F6F2] shrink-0 border border-black/10"
    />
  );
};

interface ObjectStudioDrawerProps {
  open: boolean;
  pairs: BlueprintPairItem[];
  pair: BlueprintPairItem;
  selectedObjectId: string | null;
  onClose: () => void;
  onSelectObject: (id: string | null) => void;
  onUpdatePair: (patch: Partial<BlueprintPairItem>) => void;
  onUpdateObject: (id: string, patch: Partial<StageObjectItem>) => void;
  onAddObjects: (newObjects: StageObjectItem[]) => void;
  onDeleteObject: (id: string) => void;
  onAddPair: () => void;
  onDeletePair: (id: string) => void;
  onImportPairs: (nextPairs: BlueprintPairItem[]) => void;
  onResetDefaults: () => void;
  onNotifyError: (msg: string) => void;
}

const INK_SWATCHES = ['#1E3A8A', '#1D4ED8', '#1B4D7E', '#2563EB', '#172554', '#2C3E66'];
const STAMP_SWATCHES = ['#9E2A2B', '#1E3A8A', '#1D4ED8', '#7F1D1D', '#2A4365'];

export const ObjectStudioDrawer: React.FC<ObjectStudioDrawerProps> = ({
  open,
  pairs,
  pair,
  selectedObjectId,
  onClose,
  onSelectObject,
  onUpdatePair,
  onUpdateObject,
  onAddObjects,
  onDeleteObject,
  onAddPair,
  onDeletePair,
  onImportPairs,
  onResetDefaults,
  onNotifyError,
}) => {
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  if (!open) return null;

  const selectedObj = pair.objects.find((o) => o.id === selectedObjectId) ?? pair.objects[0] ?? null;

  const handleMultiUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    const created: StageObjectItem[] = [];
    const maxZ = pair.objects.reduce((m, o) => Math.max(m, o.zIndex), 10);

    try {
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        if (!f.type.startsWith('image/')) continue;
        try {
          const dataUrl = await readUploadedFileAsDataUrl(f, 900, 0.86);
          created.push({
            id: generateObjectId(),
            name: f.name.replace(/\.[^.]+$/, '').slice(0, 22) || `오브젝트 ${i + 1}`,
            src: dataUrl,
            x: ((i % 3) - 1) * 14,
            y: ((Math.floor(i / 3) % 2) - 0.5) * 14,
            scale: 0.72,
            rotate: (i % 2 === 0 ? -1 : 1) * 4,
            zIndex: maxZ + i + 1,
            renderMode: 'lineart',
            lineArtMode: 'auto',
            strength: 64,
            contrast: 1.3,
          });
        } catch (e) {
          onNotifyError(e instanceof Error ? e.message : '이미지 변환에 실패했습니다.');
        }
      }

      if (created.length > 0) {
        onAddObjects(created);
        onSelectObject(created[created.length - 1].id);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(pairs, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bianco-pair-archive-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw new Error('올바른 페어 아카이브 JSON 형식이 아닙니다.');
      }
      onImportPairs(parsed as BlueprintPairItem[]);
    } catch (e) {
      onNotifyError(e instanceof Error ? e.message : 'JSON 불러오기에 실패했습니다.');
    }
  };

  return (
    <aside
      role="dialog"
      aria-label="오브젝트 스튜디오 편집 패널"
      className="fixed top-14 right-0 bottom-0 z-50 w-full max-w-[350px] bg-[#F7F6F2]/97 text-[#1E293B] border-l border-[#1E3A8A]/22 shadow-[-18px_0_44px_rgba(15,23,42,0.14)] flex flex-col"
    >
      {/* Header */}
      <div className="shrink-0 px-4 py-3 border-b border-[#1E3A8A]/18 flex items-center justify-between">
        <div>
          <span className="block font-ibm-mono text-[9px] tracking-[0.2em] text-[#1D4ED8] uppercase">
            {pair.code} · STUDIO
          </span>
          <h2 className="font-playfair font-bold text-base text-[#1E3A8A]">
            오브젝트 스튜디오
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="스튜디오 닫기"
          className="p-1.5 text-[#1E3A8A]/70 hover:text-[#1E3A8A] hover:bg-[#1E3A8A]/8 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-5 text-[11.5px]">
        {/* Section 1: Pair Meta & Blue Ink Tone */}
        <section className="space-y-2.5 pb-4 border-b border-dashed border-[#1E3A8A]/20">
          <div className="flex items-center justify-between">
            <span className="font-ibm-mono text-[9.5px] font-semibold tracking-[0.16em] text-[#1E3A8A] uppercase">
              페어 메타 · 잉크 컬러
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onAddPair}
                className="inline-flex items-center gap-1 px-2 py-0.5 border border-[#1E3A8A]/35 text-[#1E3A8A] hover:bg-[#1E3A8A] hover:text-[#F7F6F2] text-[10px] font-medium cursor-pointer transition-colors"
              >
                <Plus className="w-2.5 h-2.5" />
                페어 추가
              </button>
              {pairs.length > 1 && (
                <button
                  type="button"
                  onClick={() => onDeletePair(pair.id)}
                  title="현재 페어 삭제"
                  className="p-1 text-[#9E2A2B]/80 hover:text-[#9E2A2B] cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-0.5">
              <span className="block text-[9.5px] font-ibm-mono text-[#1E3A8A]/70">TITLE</span>
              <input
                type="text"
                value={pair.title}
                onChange={(e) => onUpdatePair({ title: e.target.value })}
                className="w-full px-2 py-1 bg-white border border-[#1E3A8A]/22 text-[11px] focus:outline-none focus:border-[#1D4ED8]"
              />
            </label>
            <label className="space-y-0.5">
              <span className="block text-[9.5px] font-ibm-mono text-[#1E3A8A]/70">STAMP</span>
              <input
                type="text"
                value={pair.stampText}
                onChange={(e) => onUpdatePair({ stampText: e.target.value })}
                className="w-full px-2 py-1 bg-white border border-[#1E3A8A]/22 text-[11px] uppercase focus:outline-none focus:border-[#1D4ED8]"
              />
            </label>
          </div>

          <label className="block space-y-0.5">
            <span className="block text-[9.5px] font-ibm-mono text-[#1E3A8A]/70">SUBTITLE</span>
            <input
              type="text"
              value={pair.subtitle}
              onChange={(e) => onUpdatePair({ subtitle: e.target.value })}
              className="w-full px-2 py-1 bg-white border border-[#1E3A8A]/22 text-[11px] focus:outline-none focus:border-[#1D4ED8]"
            />
          </label>

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[10px] font-ibm-mono text-[#1E3A8A]/75">잉크 톤</span>
            <div className="flex items-center gap-1.5">
              {INK_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => onUpdatePair({ inkColor: hex })}
                  style={{ backgroundColor: hex }}
                  aria-label={`잉크 색 ${hex}`}
                  className={`w-4 h-4 rounded-full cursor-pointer transition-transform hover:scale-110 ${
                    pair.inkColor === hex ? 'ring-2 ring-offset-1 ring-[#1E3A8A]' : ''
                  }`}
                />
              ))}
              <input
                type="color"
                value={pair.inkColor}
                onChange={(e) => onUpdatePair({ inkColor: e.target.value })}
                className="w-5 h-5 cursor-pointer bg-transparent border-0 p-0"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-ibm-mono text-[#1E3A8A]/75">도장 색</span>
            <div className="flex items-center gap-1.5">
              {STAMP_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => onUpdatePair({ stampColor: hex })}
                  style={{ backgroundColor: hex }}
                  aria-label={`도장 색 ${hex}`}
                  className={`w-4 h-4 rounded-full cursor-pointer transition-transform hover:scale-110 ${
                    pair.stampColor === hex ? 'ring-2 ring-offset-1 ring-[#9E2A2B]' : ''
                  }`}
                />
              ))}
            </div>
          </div>
        </section>

        {/* Section 2: Multi-Image Object Upload & Layer List */}
        <section className="space-y-2.5 pb-4 border-b border-dashed border-[#1E3A8A]/20">
          <div className="flex items-center justify-between">
            <span className="font-ibm-mono text-[9.5px] font-semibold tracking-[0.16em] text-[#1E3A8A] uppercase">
              오브젝트 목록 ({pair.objects.length})
            </span>
            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#1E3A8A] text-[#F7F6F2] hover:bg-[#1D4ED8] text-[10px] font-semibold cursor-pointer transition-colors"
            >
              <Upload className="w-3 h-3" />
              이미지 추가
            </button>
            <input
              ref={uploadInputRef}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                handleMultiUpload(e.target.files).catch(() => {});
                e.target.value = '';
              }}
            />
          </div>

          <p className="text-[10px] text-[#334155]/78 leading-relaxed">
            무대 위 오브젝트를 마우스로 드래그해 이동하고, 아래에서 라인아트 강도와 원본 전환을 조절하세요.
          </p>

          {uploading && (
            <CatLoader variant="inline" size="sm" label="converting..." inkColor={pair.inkColor} />
          )}

          <ul className="space-y-1">
            {pair.objects.map((obj) => {
              const isAct = selectedObj?.id === obj.id;
              return (
                <li
                  key={obj.id}
                  onClick={() => onSelectObject(obj.id)}
                  className={`flex items-center justify-between gap-2 px-2 py-1.5 border cursor-pointer transition-colors ${
                    isAct
                      ? 'bg-[#1E3A8A] text-[#F7F6F2] border-[#1E3A8A]'
                      : 'bg-white/80 text-[#1E293B] border-[#1E3A8A]/15 hover:border-[#1E3A8A]/45'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <ObjectThumb src={obj.src} />
                    <span className="truncate text-[11px] font-medium">{obj.name}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="font-ibm-mono text-[8.5px] opacity-75 uppercase">
                      {obj.renderMode === 'lineart' ? obj.lineArtMode : 'RAW'}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteObject(obj.id);
                      }}
                      aria-label={`${obj.name} 삭제`}
                      className={`p-0.5 cursor-pointer ${
                        isAct ? 'text-[#F7F6F2]/75 hover:text-white' : 'text-[#9E2A2B]/70 hover:text-[#9E2A2B]'
                      }`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Section 3: Selected Object Line-Art Pipeline & Transform Controls */}
        {selectedObj && (
          <section className="space-y-3 pb-4 border-b border-dashed border-[#1E3A8A]/20">
            <span className="block font-ibm-mono text-[9.5px] font-semibold tracking-[0.16em] text-[#1E3A8A] uppercase">
              선택 오브젝트: {selectedObj.name}
            </span>

            {/* Original vs Line-Art Toggle */}
            <div className="grid grid-cols-2 gap-1 bg-[#1E3A8A]/8 p-1">
              <button
                type="button"
                onClick={() => onUpdateObject(selectedObj.id, { renderMode: 'lineart' })}
                className={`py-1 text-[10.5px] font-semibold cursor-pointer transition-colors ${
                  selectedObj.renderMode === 'lineart'
                    ? 'bg-[#1E3A8A] text-[#F7F6F2]'
                    : 'text-[#1E3A8A]/75 hover:text-[#1E3A8A]'
                }`}
              >
                블루 라인아트
              </button>
              <button
                type="button"
                onClick={() => onUpdateObject(selectedObj.id, { renderMode: 'original' })}
                className={`py-1 text-[10.5px] font-semibold cursor-pointer transition-colors ${
                  selectedObj.renderMode === 'original'
                    ? 'bg-[#1E3A8A] text-[#F7F6F2]'
                    : 'text-[#1E3A8A]/75 hover:text-[#1E3A8A]'
                }`}
              >
                원본 보기
              </button>
            </div>

            {/* Line Art Pipeline Options */}
            {selectedObj.renderMode === 'lineart' && (
              <div className="space-y-2.5 bg-white/60 p-2.5 border border-[#1E3A8A]/14">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-ibm-mono text-[#1E3A8A]/80">추출 방식</span>
                  <div className="flex items-center gap-1">
                    {([
                      ['auto', '자동'],
                      ['ink', '잉크'],
                      ['sobel', '소벨'],
                    ] as [LineArtMode, string][]).map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onUpdateObject(selectedObj.id, { lineArtMode: mode })}
                        className={`px-2 py-0.5 text-[10px] border cursor-pointer ${
                          selectedObj.lineArtMode === mode
                            ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                            : 'border-[#1E3A8A]/25 text-[#1E3A8A] hover:border-[#1D4ED8]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block space-y-1">
                  <div className="flex justify-between font-ibm-mono text-[9.5px] text-[#1E3A8A]/80">
                    <span>선 강도 / 밀도</span>
                    <span className="tabular-nums">{selectedObj.strength}%</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={92}
                    value={selectedObj.strength}
                    onChange={(e) =>
                      onUpdateObject(selectedObj.id, { strength: Number(e.target.value) })
                    }
                    className="w-full accent-[#1D4ED8] cursor-pointer"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between font-ibm-mono text-[9.5px] text-[#1E3A8A]/80">
                    <span>명암 대비</span>
                    <span className="tabular-nums">{selectedObj.contrast.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.8}
                    max={2.4}
                    step={0.05}
                    value={selectedObj.contrast}
                    onChange={(e) =>
                      onUpdateObject(selectedObj.id, { contrast: Number(e.target.value) })
                    }
                    className="w-full accent-[#1D4ED8] cursor-pointer"
                  />
                </label>
              </div>
            )}

            {/* Transform Sliders: X, Y, Scale, Rotate, Z-Index */}
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-0.5">
                  <div className="flex justify-between font-ibm-mono text-[9px] text-[#1E3A8A]/75">
                    <span>X 위치</span>
                    <span className="tabular-nums">{selectedObj.x}%</span>
                  </div>
                  <input
                    type="range"
                    min={-42}
                    max={42}
                    step={0.5}
                    value={selectedObj.x}
                    onChange={(e) =>
                      onUpdateObject(selectedObj.id, { x: Number(e.target.value) })
                    }
                    className="w-full accent-[#1E3A8A] cursor-pointer"
                  />
                </label>

                <label className="space-y-0.5">
                  <div className="flex justify-between font-ibm-mono text-[9px] text-[#1E3A8A]/75">
                    <span>Y 위치</span>
                    <span className="tabular-nums">{selectedObj.y}%</span>
                  </div>
                  <input
                    type="range"
                    min={-38}
                    max={38}
                    step={0.5}
                    value={selectedObj.y}
                    onChange={(e) =>
                      onUpdateObject(selectedObj.id, { y: Number(e.target.value) })
                    }
                    className="w-full accent-[#1E3A8A] cursor-pointer"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-0.5">
                  <div className="flex justify-between font-ibm-mono text-[9px] text-[#1E3A8A]/75">
                    <span>크기</span>
                    <span className="tabular-nums">{Math.round(selectedObj.scale * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.3}
                    max={1.85}
                    step={0.02}
                    value={selectedObj.scale}
                    onChange={(e) =>
                      onUpdateObject(selectedObj.id, { scale: Number(e.target.value) })
                    }
                    className="w-full accent-[#1E3A8A] cursor-pointer"
                  />
                </label>

                <label className="space-y-0.5">
                  <div className="flex justify-between font-ibm-mono text-[9px] text-[#1E3A8A]/75">
                    <span>회전</span>
                    <span className="tabular-nums">{selectedObj.rotate}°</span>
                  </div>
                  <input
                    type="range"
                    min={-45}
                    max={45}
                    step={1}
                    value={selectedObj.rotate}
                    onChange={(e) =>
                      onUpdateObject(selectedObj.id, { rotate: Number(e.target.value) })
                    }
                    className="w-full accent-[#1E3A8A] cursor-pointer"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="font-ibm-mono text-[9.5px] text-[#1E3A8A]/75 tabular-nums">
                  레이어 Z-순서: {selectedObj.zIndex}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateObject(selectedObj.id, {
                        zIndex: Math.max(1, selectedObj.zIndex - 1),
                      })
                    }
                    className="inline-flex items-center gap-0.5 px-2 py-0.5 border border-[#1E3A8A]/25 text-[#1E3A8A] hover:bg-[#1E3A8A]/10 text-[10px] cursor-pointer"
                  >
                    <ArrowDown className="w-2.5 h-2.5" /> 뒤로
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateObject(selectedObj.id, {
                        zIndex: Math.min(39, selectedObj.zIndex + 1),
                      })
                    }
                    className="inline-flex items-center gap-0.5 px-2 py-0.5 border border-[#1E3A8A]/25 text-[#1E3A8A] hover:bg-[#1E3A8A]/10 text-[10px] cursor-pointer"
                  >
                    <ArrowUp className="w-2.5 h-2.5" /> 앞으로
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Section 4: JSON Export / Import & Default Reset */}
        <section className="space-y-2">
          <span className="block font-ibm-mono text-[9.5px] font-semibold tracking-[0.16em] text-[#1E3A8A] uppercase">
            데이터 백업 (JSON)
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center justify-center gap-1.5 py-1.5 border border-[#1E3A8A]/35 text-[#1E3A8A] hover:bg-[#1E3A8A] hover:text-[#F7F6F2] text-[10.5px] font-medium cursor-pointer transition-colors"
            >
              <Download className="w-3 h-3" />
              JSON 내보내기
            </button>
            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1.5 py-1.5 border border-[#1E3A8A]/35 text-[#1E3A8A] hover:bg-[#1E3A8A] hover:text-[#F7F6F2] text-[10.5px] font-medium cursor-pointer transition-colors"
            >
              <Upload className="w-3 h-3" />
              JSON 불러오기
            </button>
            <input
              ref={jsonInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                handleImportJson(e.target.files?.[0] ?? null).catch(() => {});
                e.target.value = '';
              }}
            />
          </div>

          <button
            type="button"
            onClick={onResetDefaults}
            className="w-full mt-1 inline-flex items-center justify-center gap-1.5 py-1.5 text-[10px] text-[#64748B] hover:text-[#9E2A2B] cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            기본 예제 오브젝트로 초기화
          </button>
        </section>
      </div>
    </aside>
  );
};
