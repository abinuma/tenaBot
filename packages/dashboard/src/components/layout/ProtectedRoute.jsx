import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { hasAnyRole } from '../../utils/roles.js';

export default function ProtectedRoute({ roles = [] }) {
  const { isAuthenticated, isLoading, roles: userRoles } = useAuth();
  const location = useLocation();

  if (isLoading)
    return (
      <main
        className="grid min-h-screen place-items-center bg-canvas p-6"
        aria-live="polite"
      >
        <div className="flex flex-col items-center gap-3 text-sm text-slate-500" role="status">
          <span
            className="h-8 w-8 animate-spin rounded-full border-4 border-slate-300 border-t-brand-600"
            aria-hidden="true"
          />
          <p className="m-0">Please wait…</p>
        </div>
      </main>
    );
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  if (!hasAnyRole(userRoles, roles)) return <Navigate to="/forbidden" replace />;
  return <Outlet />;
}
