import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { NAVIGATION } from './navigation.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { hasAnyRole, ROLE_LABELS } from '../../utils/roles.js';

function BrandMark() {
  return <div className="brand-mark" aria-hidden="true">T</div>;
}

export default function AppLayout() {
  const { roles, staff, logout } = useAuth();
  const location = useLocation();
  const visibleItems = NAVIGATION.filter(item => hasAnyRole(roles, item.roles));
  const currentItem = NAVIGATION.find(item => item.to === location.pathname);

  async function handleLogout() {
    try { await logout(); } catch { /* Local session is cleared even if the server cannot be reached. */ }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Main navigation">
        <div className="sidebar-brand">
          <BrandMark />
          <div><p className="brand-name">tenalink</p><p className="brand-caption">STAFF CONSOLE</p></div>
        </div>
        <div className="nav-section-label">WORKSPACE</div>
        <nav className="nav-list">
          {visibleItems.map(item => (
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => `nav-link${isActive ? ' nav-link-active' : ''}`}>
              <span className="nav-icon" aria-hidden="true">{item.icon}</span><span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="support-card"><span className="support-dot" /><div><p className="support-title">Platform status</p><p className="support-copy">Admin workspace</p></div></div>
          <p className="sidebar-footnote">TenaLink · Staff access</p>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-divider">/</span><strong>{currentItem?.label ?? 'Overview'}</strong></div>
          <div className="topbar-actions">
            <span className="environment-pill"><span /> Administration</span>
            <div className="user-chip"><span className="avatar">{(staff?.name || staff?.email || '?').slice(0, 1).toUpperCase()}</span><span className="user-chip-copy"><strong>{staff?.name || staff?.email}</strong><small>{roles.map(role => ROLE_LABELS[role] ?? role).join(', ')}</small></span><button className="logout-button" type="button" onClick={handleLogout}>Sign out</button></div>
          </div>
        </header>
        <main className="page-content"><Outlet /></main>
      </div>
    </div>
  );
}
