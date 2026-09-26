import { createContext, useContext, useMemo } from 'react';

const AuthContext = createContext(null);

/**
 * Part 1 provides the auth boundary consumed by protected routes and the shell.
 * Real session state and API login are wired in Phase 6 Part 2.
 */
export function AuthProvider({ children }) {
  const value = useMemo(() => ({
    status: 'signed-out',
    staff: null,
    roles: [],
    isAuthenticated: false,
  }), []);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
