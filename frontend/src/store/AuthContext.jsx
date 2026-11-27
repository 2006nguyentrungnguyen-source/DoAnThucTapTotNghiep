import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api';
import { onAuthExpired } from '../api/client';
import { authStorage } from '../api/storage';
import { realtime } from '../realtime/socket';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(() => authStorage.get());
  const [checking, setChecking] = useState(!!authStorage.get());

  const logoutLocal = useCallback(() => {
    authStorage.clear();
    setAuth(null);
    realtime.disconnect();
  }, []);

  useEffect(() => onAuthExpired(logoutLocal), [logoutLocal]);

  // Kiểm tra token còn hiệu lực khi tải lại trang
  useEffect(() => {
    if (!auth) return;
    authApi
      .me()
      .then((user) => {
        const next = { ...authStorage.get(), user };
        authStorage.set(next);
        setAuth(next);
      })
      .catch(() => logoutLocal())
      .finally(() => setChecking(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (auth?.accessToken && auth.user) realtime.connect({ kind: 'staff', token: auth.accessToken, role: auth.user.role });
  }, [auth?.accessToken, auth?.user]);

  const login = useCallback(async (username, password) => {
    const res = await authApi.login({ username: username.trim().toLowerCase(), password });
    const next = { accessToken: res.accessToken, refreshToken: res.refreshToken, user: res.user };
    authStorage.set(next);
    setAuth(next);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout(authStorage.get()?.refreshToken);
    } catch {
      /* noop */
    }
    logoutLocal();
  }, [logoutLocal]);

  const value = useMemo(
    () => ({
      user: auth?.user || null,
      isAuthenticated: !!auth?.user,
      checking,
      login,
      logout,
      hasRole: (...roles) => !!auth?.user && roles.includes(auth.user.role),
    }),
    [auth, checking, login, logout],
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
