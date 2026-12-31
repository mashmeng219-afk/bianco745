import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { ADMIN_EMAIL, auth, googleProvider, testConnection } from './config';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

export function detectInAppBrowser(): string | null {
  if (typeof navigator === 'undefined') return null;
  const ua = navigator.userAgent;
  if (/KAKAOTALK/i.test(ua)) return '카카오톡';
  if (/Instagram/i.test(ua)) return '인스타그램';
  if (/NAVER\(inapp/i.test(ua)) return '네이버';
  if (/FBAN|FBAV/i.test(ua)) return '페이스북';
  if (/Line\//i.test(ua)) return '라인';
  if (/Twitter/i.test(ua)) return 'X(트위터)';
  return null;
}

export function isStandaloneDisplay(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const FirebaseAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    testConnection().catch(() => {});
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Strictly false until authReady === true so edit UI never flashes for guests
  const isAdmin = Boolean(
    authReady &&
      user &&
      user.emailVerified === true &&
      typeof user.email === 'string' &&
      user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      const inApp = detectInAppBrowser();
      if (code === 'auth/popup-blocked') {
        setAuthError(
          inApp
            ? `${inApp} 인앱 브라우저에서는 Google 로그인 팝업이 차단됩니다. Safari 또는 Chrome 등 외부 브라우저로 열어 로그인해 주세요.`
            : isStandaloneDisplay()
              ? '홈 화면 앱에서 로그인 팝업이 차단되었습니다. 브라우저 설정에서 팝업을 허용하거나 Safari/Chrome으로 열어 로그인해 주세요.'
              : '브라우저 팝업이 차단되었습니다. 팝업 허용 후 다시 시도해 주세요.'
        );
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          `현재 주소(${window.location.hostname})가 Firebase 승인 도메인에 등록되어 있지 않습니다.`
        );
      } else if (code === 'auth/operation-not-supported-in-this-environment' || code === 'auth/web-storage-unsupported') {
        setAuthError(
          '현재 모바일 브라우저 환경에서는 Google 로그인 팝업을 지원하지 않습니다. Safari 또는 Chrome 일반 탭에서 시도해 주세요.'
        );
      } else {
        setAuthError(
          err instanceof Error
            ? `로그인에 실패했습니다: ${err.message}`
            : 'Google 로그인에 실패했습니다.'
        );
      }
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    try {
      await signOut(auth);
    } catch (err) {
      setAuthError(
        err instanceof Error ? `로그아웃 실패: ${err.message}` : '로그아웃에 실패했습니다.'
      );
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        authError,
        signInWithGoogle,
        signOutUser,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside FirebaseAuthProvider');
  }
  return ctx;
}
