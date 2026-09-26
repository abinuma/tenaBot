import { NavLink, Outlet } from 'react-router-dom';
import { NAVIGATION } from './navigation.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { hasAnyRole, ROLE_LABELS } from '../../utils/roles.js';

function BrandMark() {
  return <div className="brand-mark" aria-hidden="true">T</div>;
}

export default function AppLayout() {
  const { roles } = useAuth();
  const visibleItems = NAVIGATION.filter(item => hasAnyRole(roles, item.roles));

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
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-divider">/</span><strong>Overview</strong></div>
          <div className="topbar-actions">
            <span className="environment-pill"><span /> Administration</span>
            <div className="user-chip" aria-label="Signed out"><span className="avatar">?</span><span className="user-chip-copy"><strong>Not signed in</strong><small>{roles.length ? roles.map(role => ROLE_LABELS[role] ?? role).join(', ') : 'Staff account'}</small></span></div>
          </div>
        </header>
        <main className="page-content"><Outlet /></main>
      </div>
    </div>
  );
}
