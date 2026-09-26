import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { hasAnyRole } from '../../utils/roles.js';

export default function ProtectedRoute({ roles = [] }) {
  const { isAuthenticated, roles: userRoles } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  if (!hasAnyRole(userRoles, roles)) return <Navigate to="/forbidden" replace />;
  return <Outlet />;
}
