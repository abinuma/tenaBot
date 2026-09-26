import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { hasAnyRole } from '../../utils/roles.js';

export default function ProtectedRoute({ roles = [] }) {
  const { isAuthenticated, isLoading, roles: userRoles } = useAuth();
  const location = useLocation();

  if (isLoading) return <main className="auth-page" aria-live="polite"><p className="auth-copy">Restoring your staff session…</p></main>;
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  if (!hasAnyRole(userRoles, roles)) return <Navigate to="/forbidden" replace />;
  return <Outlet />;
}
