import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] left-[max(0.75rem,env(safe-area-inset-left))] z-[120] inline-flex items-center gap-2 px-3 py-2 bg-[#1E293B] border border-[#F59E0B]/70 text-[#FEF3C7] text-[11px] font-medium shadow-lg max-w-[calc(100vw-1.5rem)]"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" />
      <span>오프라인 모드 · 저장된 캐시 데이터를 표시 중입니다.</span>
    </div>
  );
};
