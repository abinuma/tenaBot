import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { hasAnyRole } from '../../utils/roles.js';

export default function ProtectedRoute({ roles = [] }) {
  const { isAuthenticated, isLoading, roles: userRoles } = useAuth();
  const location = useLocation();

  if (isLoading)
    return (
      <main
        className="grid min-h-screen place-items-center bg-[radial-gradient(ellipse_at_top_right,_#e3f2ed,_transparent_50%),_#f5f7fb] p-6"
        aria-live="polite"
      >
        <p className="text-sm text-slate-500">Restoring your staff session…</p>
      </main>
    );
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  if (!hasAnyRole(userRoles, roles)) return <Navigate to="/forbidden" replace />;
  return <Outlet />;
}
