import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { NAVIGATION } from './navigation.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { hasAnyRole, ROLE_LABELS } from '../../utils/roles.js';

function BrandMark() {
  return (
    <img className="h-10 w-10 shrink-0 object-contain" src="/logo.webp" alt="TenaLink" />
  );
}

export default function AppLayout() {
  const { roles, staff, logout } = useAuth();
  const location = useLocation();
  const visibleItems = NAVIGATION.filter(item => hasAnyRole(roles, item.roles));
  const currentItem = NAVIGATION.find(item => item.to === location.pathname);
  const [nightMode, setNightMode] = useState(() => {
    try {
      return window.localStorage.getItem('tenalink.dashboard.night-mode') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', nightMode);
    try {
      window.localStorage.setItem('tenalink.dashboard.night-mode', String(nightMode));
    } catch {
      // Keep the current page theme even when browser storage is unavailable.
    }
  }, [nightMode]);

  async function handleLogout() {
    try {
      await logout();
    } catch {
      /* Local session is cleared even if the server cannot be reached. */
    }
  }

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      <aside
        className="flex w-[68px] shrink-0 flex-col border-r border-slate-200 bg-white px-2 py-5 md:w-[218px] md:px-4 md:py-6 xl:w-[248px]"
        aria-label="Main navigation"
      >
        <div className="mb-8 flex items-center gap-3 px-1.5 md:px-2.5">
          <BrandMark />
          <div className="hidden md:block">
            <p className="m-0 font-serif text-xl font-bold leading-none tracking-tight text-ink">
              tenalink
            </p>
            <p className="mb-0 mt-1 text-[9px] font-bold tracking-[1.4px] text-slate-400">
              STAFF CONSOLE
            </p>
          </div>
        </div>
        <div className="hidden px-3 pb-2.5 text-[9px] font-extrabold tracking-[1.4px] text-slate-400 md:block">
          WORKSPACE
        </div>
        <nav className="grid gap-1" aria-label="Workspace">
          {visibleItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              title={item.label}
              className={({ isActive }) =>
                `flex min-h-11 items-center justify-center gap-3 rounded-lg px-0 text-slate-500 transition-colors hover:bg-slate-50 hover:text-brand-700 md:justify-start md:px-3 ${isActive ? 'bg-brand-50 font-bold text-brand-700' : 'font-medium'}`
              }
            >
              <span className="inline-flex w-[18px] shrink-0 justify-center" aria-hidden="true">
                {item.icon.startsWith('/') ? (
                  <img className="h-[18px] w-[18px] object-contain" src={item.icon} alt="" />
                ) : (
                  <span className="text-lg leading-none">{item.icon}</span>
                )}
              </span>
              <span className="hidden text-[13px] md:inline">{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto hidden md:block">
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
            <span className="mx-1 h-2 w-2 rounded-full bg-emerald-500 ring-4 ring-emerald-50" />
            <div>
              <p className="m-0 text-[11px] font-bold">Platform status</p>
              <p className="mb-0 mt-1 text-[10px] text-slate-400">Admin workspace</p>
            </div>
          </div>
          <p className="mb-0 ml-3 mt-4 text-[10px] text-slate-400">TenaLink · Staff access</p>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex h-[72px] items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-7 xl:px-11">
          <div className="flex items-center gap-2.5 text-xs text-slate-400">
            <span>Workspace</span>
            <span className="text-slate-300">/</span>
            <strong className="font-semibold text-slate-700">
              {currentItem?.label ?? 'Overview'}
            </strong>
          </div>
          <div className="flex items-center gap-3 sm:gap-5">
            <button
              className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-slate-200 px-2.5 text-[10px] font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-brand-700 sm:px-3"
              type="button"
              aria-pressed={nightMode}
              onClick={() => setNightMode(value => !value)}
            >
              <span aria-hidden="true">{nightMode ? '☀' : '☾'}</span>
              <span className="hidden sm:inline">{nightMode ? 'Day mode' : 'Night mode'}</span>
              <span className="sr-only sm:hidden">{nightMode ? 'Switch to day mode' : 'Switch to night mode'}</span>
            </button>
            <span className="hidden items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50/70 px-2.5 py-1.5 text-[10px] font-semibold text-emerald-900 sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              Administration
            </span>
            <div className="flex items-center gap-2 border-l-0 pl-0 sm:border-l sm:border-slate-200 sm:pl-5">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-sm text-slate-500">
                {(staff?.name || staff?.email || '?').slice(0, 1).toUpperCase()}
              </span>
              <span className="hidden min-w-0 sm:grid sm:gap-0.5">
                <strong className="max-w-40 truncate text-[11px] font-semibold">
                  {staff?.name || staff?.email}
                </strong>
                <small className="max-w-48 truncate text-[10px] text-slate-400">
                  {roles.map(role => ROLE_LABELS[role] ?? role).join(', ')}
                </small>
              </span>
              <button
                className="rounded-md px-2 py-1.5 text-[10px] font-bold text-slate-500 hover:bg-slate-50 hover:text-brand-700"
                type="button"
                onClick={handleLogout}
              >
                Sign out
              </button>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-screen-2xl px-4 py-6 sm:px-7 sm:py-9 xl:px-11">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
