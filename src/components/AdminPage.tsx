import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Database,
  LogIn,
  LogOut,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../firebase/authContext';
import { ADMIN_EMAIL } from '../firebase/config';
import {
  fetchMigrationStatus,
  migrateLocalDataToFirestore,
  MigrationSummary,
} from '../firebase/archiveRepo';
import { CatLoader } from './CatLoader';

interface AdminPageProps {
  onBackToArchive: () => void;
}

export const AdminPage: React.FC<AdminPageProps> = ({ onBackToArchive }) => {
  const { user, authReady, isAdmin, authError, signInWithGoogle, signOutUser, clearAuthError } =
    useAuth();

  const [migrating, setMigrating] = useState(false);
  const [progress, setProgress] = useState<string>('');
  const [migrateError, setMigrateError] = useState<string | null>(null);
  const [summary, setSummary] = useState<MigrationSummary | null>(null);
  const [lastStatus, setLastStatus] = useState<{
    updatedAt?: string;
    counts?: Record<string, number>;
  } | null>(null);

  useEffect(() => {
    if (!isAdmin) return;
    fetchMigrationStatus().then((st) => {
      if (st) setLastStatus(st);
    });
  }, [isAdmin]);

  const handleMigrate = async () => {
    if (!isAdmin || !user?.email || migrating) return;
    setMigrating(true);
    setMigrateError(null);
    setSummary(null);
    try {
      const res = await migrateLocalDataToFirestore(user.email, (msg) => setProgress(msg));
      setSummary(res);
      const updated = await fetchMigrationStatus();
      if (updated) setLastStatus(updated);
    } catch (err) {
      setMigrateError(
        err instanceof Error ? err.message : '데이터 이전 중 오류가 발생했습니다.'
      );
    } finally {
      setMigrating(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#1E3A8A] flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-[#FCFBF7] border border-[#1E3A8A]/25 shadow-[0_24px_60px_rgba(30,58,138,0.12)] p-7 sm:p-9 space-y-6">
        <div className="space-y-1.5 border-b border-[#1E3A8A]/15 pb-4">
          <p className="font-ibm-mono text-[10px] tracking-[0.2em] uppercase opacity-65">
            ADMIN CONSOLE
          </p>
          <h1 className="font-playfair italic text-3xl font-bold text-[#1E3A8A]">
            Bianco Archive
          </h1>
          <p className="text-xs text-[#334155]">
            관리자 전용 로그인 및 서버 데이터 관리 페이지입니다.
          </p>
        </div>

        {!authReady ? (
          <div className="py-10 flex flex-col items-center justify-center gap-3">
            <CatLoader variant="inline" size="sm" label="인증 상태 확인 중..." />
          </div>
        ) : !user ? (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-[#475569]">
              편집과 데이터 이전은 지정된 관리자 계정으로 Google 로그인한 경우에만 허용됩니다.
            </p>
            <button
              type="button"
              onClick={() => signInWithGoogle()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#1E3A8A] text-[#F7F6F2] text-xs font-semibold tracking-[0.04em] hover:bg-[#1D4ED8] transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Google 계정으로 로그인</span>
            </button>
          </div>
        ) : !isAdmin ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 p-3.5 bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-xs">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">관리자 권한이 없는 계정입니다.</p>
                <p className="opacity-85 break-all">
                  현재 계정: {user.email || '(알 수 없음)'}
                </p>
                <p className="opacity-80">허용된 계정: {ADMIN_EMAIL}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => signOutUser()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-[#1E3A8A]/35 text-[#1E3A8A] text-xs font-semibold hover:bg-[#1E3A8A] hover:text-[#F7F6F2] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>로그아웃</span>
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="p-3.5 bg-[#EFF6FF] border border-[#1E3A8A]/20 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-ibm-mono text-[9.5px] tracking-[0.16em] uppercase text-[#1D4ED8]">
                  VERIFIED ADMIN
                </p>
                <p className="text-xs font-semibold text-[#1E293B] truncate">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => signOutUser()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#1E3A8A]/30 text-[11px] font-medium hover:bg-[#1E3A8A] hover:text-[#F7F6F2] transition-colors cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>로그아웃</span>
              </button>
            </div>

            {/* Non-destructive Local -> Firestore Migration Tool */}
            <div className="space-y-3 pt-1">
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-[#1E293B] flex items-center gap-1.5">
                  <Database className="w-4 h-4 text-[#1E3A8A]" />
                  <span>데이터 옮기기</span>
                </h2>
                <p className="text-[11.5px] leading-relaxed text-[#475569]">
                  이 브라우저(localStorage · IndexedDB)에 저장된 메인 화면, 편지지, 페어 아카이브,
                  로그 아카이브 및 이미지를 서버(Firestore)로 안전하게 복사합니다. 기존 브라우저
                  데이터는 삭제되지 않습니다.
                </p>
              </div>

              <button
                type="button"
                onClick={handleMigrate}
                disabled={migrating}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#1E3A8A] text-[#F7F6F2] text-xs font-semibold hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Database className="w-4 h-4" />
                <span>{migrating ? '이전 중...' : '데이터 옮기기'}</span>
              </button>

              {progress && (
                <p className="text-[11px] font-ibm-mono text-[#1E3A8A] leading-relaxed bg-[#F7F6F2] p-2.5 border border-[#1E3A8A]/15">
                  {progress}
                </p>
              )}

              {summary && (
                <div
                  className={`p-3 border text-[11.5px] space-y-1.5 ${
                    summary.verified
                      ? 'bg-[#ECFDF5] border-[#6EE7B7] text-[#065F46]'
                      : 'bg-[#FEF3C7] border-[#FCD34D] text-[#92400E]'
                  }`}
                >
                  <p className="font-semibold flex items-center gap-1.5">
                    {summary.verified ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>
                      {summary.verified
                        ? '이전 및 서버에서 다시 읽기 검증 완료'
                        : '이전 완료 (일부 검증 경고)'}
                    </span>
                  </p>
                  <p>
                    이미지 {summary.mediaAssets}건 · 메인 {summary.blueprintPairs}건 · 편지지{' '}
                    {summary.letterIntro ? '1건' : '0건'} · 페어 {summary.pairArchiveItems}건 · 작품{' '}
                    {summary.seriesCount}권 · 로그 {summary.logCount}편
                  </p>
                  <p className="text-[10.5px] opacity-85">
                    기존 브라우저(localStorage · IndexedDB) 데이터는 삭제되지 않고 그대로 보관됩니다.
                  </p>
                  {summary.verificationErrors.length > 0 && (
                    <ul className="list-disc list-inside text-[10.5px] space-y-0.5 pt-1 border-t border-[#F59E0B]/40">
                      {summary.verificationErrors.map((msg, i) => (
                        <li key={i} className="break-words">
                          {msg}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {lastStatus?.updatedAt && !summary && (
                <p className="text-[10.5px] text-[#64748B] font-ibm-mono">
                  최근 서버 이전: {new Date(lastStatus.updatedAt).toLocaleString('ko-KR')}
                </p>
              )}
            </div>
          </div>
        )}

        {(authError || migrateError) && (
          <div className="flex items-start gap-2 p-3 bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-[11.5px]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="flex-1 break-words">{authError || migrateError}</span>
            <button
              type="button"
              onClick={() => {
                clearAuthError();
                setMigrateError(null);
              }}
              className="underline text-[10.5px] cursor-pointer"
            >
              닫기
            </button>
          </div>
        )}

        <div className="pt-3 border-t border-[#1E3A8A]/15 flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToArchive}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E3A8A] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>아카이브로 돌아가기</span>
          </button>
          <span className="font-ibm-mono text-[9.5px] text-[#64748B]">/admin</span>
        </div>
      </div>
    </div>
  );
};
