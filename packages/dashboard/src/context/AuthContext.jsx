import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi, getSessionTokens, setUnauthorizedHandler } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [status, setStatus] = useState(getSessionTokens() ? 'loading' : 'signed-out');
  const [staff, setStaff] = useState(null);
  const [error, setError] = useState(null);

  const loadStaff = useCallback(async () => {
    const currentStaff = await authApi.me();
    setStaff(currentStaff);
    setStatus('signed-in');
    setError(null);
    return currentStaff;
  }, []);

  const clearStaff = useCallback(() => {
    setStaff(null);
    setStatus('signed-out');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearStaff);
    if (!getSessionTokens()) return () => setUnauthorizedHandler(null);
    loadStaff().catch(() => clearStaff());

    const heartbeat = setInterval(() => {
      authApi.me().catch(() => clearStaff());
    }, 15_000);

    return () => {
      clearInterval(heartbeat);
      setUnauthorizedHandler(null);
    };
  }, [clearStaff, loadStaff]);

  const login = useCallback(
    async credentials => {
      setStatus('authenticating');
      setError(null);
      try {
        await authApi.login(credentials);
        await loadStaff();
        return true;
      } catch (loginError) {
        setStaff(null);
        setStatus('signed-out');
        setError(loginError);
        throw loginError;
      }
    },
    [loadStaff]
  );

  const verifyMagicLink = useCallback(
    async token => {
      setStatus('authenticating');
      setError(null);
      try {
        const result = await authApi.verifyMagicLink(token);
        await loadStaff();
        return result;
      } catch (verifyError) {
        setStaff(null);
        setStatus('signed-out');
        setError(verifyError);
        throw verifyError;
      }
    },
    [loadStaff]
  );

  const logout = useCallback(async () => {
    setStatus('signing-out');
    try {
      await authApi.logout();
    } finally {
      clearStaff();
    }
  }, [clearStaff]);

  const value = useMemo(
    () => ({
      status,
      staff,
      roles: staff?.roles ?? [],
      isAuthenticated: status === 'signed-in' && Boolean(staff),
      isLoading: status === 'loading' || status === 'authenticating',
      error,
      login,
      verifyMagicLink,
      logout,
    }),
    [status, staff, error, login, verifyMagicLink, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
