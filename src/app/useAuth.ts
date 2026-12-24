import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';

// Google sign-in: who is signed in, whether they're on the admin list, and signing in, out and
// leaving (deleting the account). Firebase loads after the first paint; the admin check comes
// back a moment after sign-in and the server rules check it again for every admin action.

const loadAuthApi = () => import('../authApi');
type AuthApi = Awaited<ReturnType<typeof loadAuthApi>>;
const rankApi = () => import('../api/leaderboardService');

export type LoginResult = { success: true } | { success: false; error: string };

function loginError(code: string | undefined): string {
  switch (code) {
    case 'auth/popup-closed-by-user':
      return '로그인 창이 닫혔어요. 다시 시도해 주세요.';
    case 'auth/popup-blocked':
      return '팝업이 차단됐어요. 브라우저에서 팝업을 허용해 주세요.';
    case 'auth/cancelled-popup-request':
      return '이전 로그인 요청이 취소됐어요.';
    case 'auth/network-request-failed':
      return '네트워크 연결을 확인해 주세요.';
    case 'auth/unauthorized-domain':
      return '이 주소에서는 아직 Google 로그인을 쓸 수 없어요. 게스트로 플레이해도 이 기기에 기록이 저장돼요.';
    default:
      return '로그인 중 오류가 발생했어요.';
  }
}

/** `onSignIn` runs once per sign-in (also when the app opens already signed in) */
export function useAuth(onSignIn: (u: User) => void) {
  const [user, setUser] = useState<User | null>(null);
  const userRef = useRef<User | null>(null);
  userRef.current = user;
  /** Bumped when the signed-in user's details are refreshed in place (newest Google photo) */
  const [, setUserTick] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);
  // Kept once loaded so the Google popup opens straight from the click (no await before it)
  const authApiRef = useRef<AuthApi | null>(null);
  const onSignInRef = useRef(onSignIn);
  onSignInRef.current = onSignIn;

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;
    loadAuthApi().then((authApi) => {
      if (cancelled) return;
      authApiRef.current = authApi;
      unsubscribe = authApi.onAuthStateChanged(authApi.auth, (u) => {
        userRef.current = u;
        setUser(u);
        setIsAdmin(false);
        if (!u) return;
        // A newer Google photo from a sign-in on another device: fetch the account again
        u.reload()
          .then(() => authApi.auth.currentUser?.uid === u.uid && setUserTick((t) => t + 1))
          .catch(() => {});
        onSignInRef.current(u);
        rankApi()
          .then((api) => api.adminRole(u.email))
          .then((role) => authApi.auth.currentUser?.uid === u.uid && setIsAdmin(role !== null))
          .catch(() => {});
      });
    });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  const login = useCallback(async (): Promise<LoginResult> => {
    try {
      const authApi = authApiRef.current ?? (await loadAuthApi());
      await authApi.signInWithPopup(authApi.auth, authApi.googleProvider);
      return { success: true };
    } catch (err) {
      console.warn('Google sign-in failed:', err);
      return { success: false, error: loginError((err as { code?: string })?.code) };
    }
  }, []);

  const logout = useCallback(async (): Promise<boolean> => {
    try {
      const authApi = authApiRef.current ?? (await loadAuthApi());
      await authApi.signOut(authApi.auth);
      return true;
    } catch (err) {
      console.warn('Sign out failed:', err);
      return false;
    }
  }, []);

  /** Google asks the player to confirm it's them (a recent sign-in is needed to delete an account) */
  const confirmIdentity = useCallback(async (): Promise<'ok' | 'cancelled' | 'error'> => {
    try {
      const authApi = authApiRef.current ?? (await loadAuthApi());
      const u = authApi.auth.currentUser;
      if (!u) return 'error';
      await authApi.reauthenticateWithPopup(u, authApi.googleProvider);
      return 'ok';
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return 'cancelled';
      console.warn('Re-authentication failed:', err);
      return 'error';
    }
  }, []);

  /** Delete the Google sign-in account itself (last step of leaving) */
  const deleteSignIn = useCallback(async (): Promise<boolean> => {
    try {
      const authApi = authApiRef.current ?? (await loadAuthApi());
      const u = authApi.auth.currentUser;
      if (!u) return false;
      await authApi.deleteUser(u);
      return true;
    } catch (err) {
      console.warn('Deleting the sign-in failed:', err);
      return false;
    }
  }, []);

  return { user, userRef, isAdmin, login, logout, confirmIdentity, deleteSignIn };
}
