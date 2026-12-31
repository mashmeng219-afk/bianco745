import React, { useEffect, useRef } from 'react';
import { RefreshCw } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';

function isActivelyTyping(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  return (
    el.tagName === 'INPUT' ||
    el.tagName === 'TEXTAREA' ||
    el.tagName === 'SELECT' ||
    el.isContentEditable
  );
}

/**
 * Registers the service worker with autoUpdate, checks for new builds whenever
 * the user returns to the app, and applies updates immediately without
 * interrupting active text editing.
 */
export const PWAUpdater: React.FC = () => {
  const regRef = useRef<ServiceWorkerRegistration | null>(null);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      regRef.current = registration;
      // Check immediately for a newer build on launch
      registration.update().catch(() => {});
    },
  });

  // Re-check for updated assets when user re-opens / focuses the app or every 15 minutes
  useEffect(() => {
    const checkUpdate = () => {
      if (navigator.onLine) {
        regRef.current?.update().catch(() => {});
      }
    };
    const onVisibility = () => {
      if (!document.hidden) checkUpdate();
    };
    const timer = window.setInterval(checkUpdate, 15 * 60 * 1000);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', checkUpdate);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', checkUpdate);
    };
  }, []);

  // Apply waiting update immediately when safe (not typing in an editor)
  useEffect(() => {
    if (!needRefresh) return;
    if (!isActivelyTyping()) {
      updateServiceWorker(true).catch(() => {});
    }
  }, [needRefresh, updateServiceWorker]);

  if (!needRefresh) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[125] inline-flex items-center gap-2.5 px-3.5 py-2 bg-[#1E3A8A] border border-[#F7F6F2]/35 text-[#F7F6F2] text-xs shadow-xl max-w-[calc(100vw-1.5rem)]"
    >
      <span className="truncate">새 버전이 준비되었습니다.</span>
      <button
        type="button"
        onClick={() => {
          updateServiceWorker(true).catch(() => {});
        }}
        className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[34px] px-3 bg-[#F7F6F2] text-[#1E3A8A] text-[11px] font-bold hover:brightness-95 cursor-pointer shrink-0"
      >
        <RefreshCw className="w-3 h-3" />
        <span>반영</span>
      </button>
    </div>
  );
};
