import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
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
  const visibleItems = NAVIGATION.filter(item => hasAnyRole(roles, item.roles));
  const [profileOpen, setProfileOpen] = useState(false);
  const profileMenuRef = useRef(null);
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

  useEffect(() => {
    if (!profileOpen) return undefined;
    function closeProfileMenu(event) {
      if (event.type === 'keydown' && event.key === 'Escape') {
        setProfileOpen(false);
      } else if (event.type === 'pointerdown' && !profileMenuRef.current?.contains(event.target)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('pointerdown', closeProfileMenu);
    document.addEventListener('keydown', closeProfileMenu);
    return () => {
      document.removeEventListener('pointerdown', closeProfileMenu);
      document.removeEventListener('keydown', closeProfileMenu);
    };
  }, [profileOpen]);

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
        <div className="mt-auto">
          <div className="hidden rounded-xl border border-slate-200 p-3 md:flex md:items-center md:gap-3">
            <span className="mx-1 h-2 w-2 rounded-full bg-emerald-500 ring-4 ring-emerald-50" />
            <div>
              <p className="m-0 text-[11px] font-bold">Platform status</p>
              <p className="mb-0 mt-1 text-[10px] text-slate-400">Admin workspace</p>
            </div>
          </div>
          <p className="mb-0 ml-3 mt-4 hidden text-[10px] text-slate-400 md:block">TenaLink · Staff access</p>
          <button
            className="relative ml-1.5 mt-4 grid h-10 w-10 place-items-center overflow-hidden rounded-full border border-slate-200 bg-white text-slate-700 transition-colors duration-300 hover:border-brand-300 hover:bg-brand-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600 md:ml-3"
            type="button"
            aria-label={nightMode ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={nightMode}
            title={nightMode ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={() => setNightMode(value => !value)}
          >
            <img
              className={`pointer-events-none absolute inset-0 m-auto h-5 w-5 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] dark:invert ${nightMode ? 'rotate-0 scale-100 opacity-100' : '-rotate-90 scale-50 opacity-0'}`}
              src="/sun.svg"
              alt=""
              aria-hidden="true"
            />
            <img
              className={`pointer-events-none absolute inset-0 m-auto h-5 w-5 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${nightMode ? 'rotate-90 scale-50 opacity-0' : 'rotate-0 scale-100 opacity-100'}`}
              src="/moon.svg"
              alt=""
              aria-hidden="true"
            />
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex h-[72px] items-center justify-end border-b border-slate-200 bg-white px-4 sm:px-7 xl:px-11">
          <div className="flex items-center gap-3 sm:gap-5">
            <div className="relative border-l-0 pl-0 sm:border-l sm:border-slate-200 sm:pl-5" ref={profileMenuRef}>
              <button
                className="grid h-10 w-10 place-items-center rounded-full transition-colors hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"
                type="button"
                aria-label="Open profile menu"
                aria-haspopup="menu"
                aria-expanded={profileOpen}
                onClick={() => setProfileOpen(value => !value)}
              >
                <img className="h-7 w-7 object-contain" src="/profile.svg" alt="" />
              </button>
              {profileOpen && <section
                className="absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-4 shadow-xl"
                role="menu"
                aria-label="Profile options"
              >
                <p className="m-0 text-xs font-bold text-slate-800">
                  {roles.map(role => ROLE_LABELS[role] ?? role).join(', ') || 'Staff'}
                </p>
                {staff?.name && <p className="mb-0 mt-1 text-xs text-slate-600">{staff.name}</p>}
                <p className="mb-3 mt-1 break-all text-[11px] text-slate-500">{staff?.email}</p>
                <button
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-left text-xs font-bold text-slate-700 transition-colors hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700"
                  type="button"
                  role="menuitem"
                  onClick={() => { setProfileOpen(false); handleLogout(); }}
                >
                  Sign out
                </button>
              </section>}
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
