import React, { useState } from 'react';
import { Download, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  tone?: 'light' | 'dark';
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  tone = 'light',
  compact = false,
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Already running as an installed standalone PWA
  if (isInstalled) return null;

  const baseTone =
    tone === 'light'
      ? 'border-[#1E3A8A]/28 text-[#1E3A8A] hover:bg-[#1E3A8A] hover:text-[#F7F6F2]'
      : 'border-[#F3EDE3]/28 text-[#F3EDE3] hover:bg-[#F3EDE3] hover:text-[#17110E]';

  // Chromium / Android / Desktop native install prompt
  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          install().catch(() => {});
        }}
        title="홈 화면에 앱으로 설치"
        aria-label="앱 설치"
        className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 px-2.5 sm:px-2.5 sm:py-1 border font-ibm-mono text-[10px] font-medium tracking-[0.08em] uppercase whitespace-nowrap shrink-0 cursor-pointer transition-colors ${baseTone} ${className}`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        {!compact && <span className="hidden sm:inline">앱 설치</span>}
      </button>
    );
  }

  // iOS Safari guided install (no native beforeinstallprompt on WebKit)
  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="iPhone · iPad 홈 화면에 추가"
          aria-label="홈 화면에 추가 안내"
          className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 px-2.5 sm:px-2.5 sm:py-1 border font-ibm-mono text-[10px] font-medium tracking-[0.08em] uppercase whitespace-nowrap shrink-0 cursor-pointer transition-colors ${baseTone} ${className}`}
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          {!compact && <span className="hidden sm:inline">앱 설치</span>}
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="홈 화면에 추가 안내"
            className="fixed inset-0 z-[180] bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-[calc(1rem+env(safe-area-inset-top))]"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm bg-[#FCFBF7] text-[#1E3A8A] border border-[#1E3A8A]/25 shadow-2xl p-5 sm:p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#1E3A8A]/15 pb-3">
                <div>
                  <p className="font-ibm-mono text-[9.5px] tracking-[0.18em] uppercase opacity-65">
                    INSTALL APP
                  </p>
                  <h3 className="font-playfair font-bold text-lg text-[#1E3A8A]">
                    홈 화면에 추가하기
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="안내 닫기"
                  className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 flex items-center justify-center text-[#1E3A8A]/70 hover:text-[#1E3A8A] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <ol className="space-y-3 text-xs leading-relaxed text-[#334155]">
                <li className="flex items-start gap-2.5">
                  <Share className="w-4 h-4 text-[#1E3A8A] shrink-0 mt-0.5" />
                  <span>
                    하단 Safari 도구 막대에서 <strong>공유</strong> 버튼을 누릅니다.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <PlusSquare className="w-4 h-4 text-[#1E3A8A] shrink-0 mt-0.5" />
                  <span>
                    메뉴를 내려 <strong>홈 화면에 추가</strong>를 선택하고 오른쪽 상단의{' '}
                    <strong>추가</strong>를 누르면 주소창 없는 앱으로 실행됩니다.
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] bg-[#1E3A8A] text-[#F7F6F2] text-xs font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
              >
                확인
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
