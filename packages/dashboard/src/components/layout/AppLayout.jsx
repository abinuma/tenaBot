import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { NAVIGATION } from './navigation.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { ALL_ROLE_LABELS, hasAnyRole, ROLE_LABELS } from '../../utils/roles.js';
import { ToastProvider } from '../../context/ToastContext.jsx';

function BrandMark() {
  return (
    <img className="h-10 w-10 shrink-0 object-contain" src="/logo.webp" alt="TenaLink" />
  );
}

export default function AppLayout() {
  const { roles, staff, logout } = useAuth();
  const visibleItems = NAVIGATION.filter(item => hasAnyRole(roles, item.roles));
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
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
    <ToastProvider>
    <div className="flex min-h-screen bg-canvas text-ink">
      <aside
        className="hidden w-[68px] shrink-0 flex-col border-r border-slate-200 bg-white px-2 py-5 md:flex md:w-[218px] md:px-4 md:py-6 xl:w-[248px]"
        aria-label="Main navigation"
      >
        <div className="mb-8 flex items-center gap-3 px-1.5 md:px-2.5">
          <BrandMark />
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
              {({ isActive }) => (
                <>
                  <span className="inline-flex w-[18px] shrink-0 justify-center" aria-hidden="true">
                    {item.icon.startsWith('/') ? (
                      <img
                        className={`h-[18px] w-[18px] object-contain ${isActive ? 'sidebar-icon-active' : 'sidebar-icon'}`}
                        src={item.icon}
                        alt=""
                      />
                    ) : (
                      <span className="text-lg leading-none">{item.icon}</span>
                    )}
                  </span>
                  <span className="hidden text-[13px] md:inline">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto">
          <button
            className="relative ml-1.5 mt-4 grid h-10 w-10 place-items-center overflow-hidden rounded-full border border-slate-300 bg-white text-slate-700 transition-colors duration-300 hover:border-brand-300 hover:bg-brand-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600 md:ml-3"
            type="button"
            aria-label={nightMode ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={nightMode}
            title={nightMode ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={() => setNightMode(value => !value)}
          >
            <img
              className={`theme-sun-icon pointer-events-none absolute inset-0 m-auto h-5 w-5 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${nightMode ? 'rotate-0 scale-100 opacity-100' : '-rotate-90 scale-50 opacity-0'}`}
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
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 md:h-[72px] md:justify-end md:px-4 sm:px-7 xl:px-11">
          <NavLink
            to="/"
            className="flex items-center gap-2 md:hidden"
            aria-label="TenaLink Home"
          >
            <BrandMark />
            <span className="font-serif text-lg font-semibold text-slate-800">TenaLink</span>
          </NavLink>
          <button
            className="ml-auto grid h-10 w-10 place-items-center rounded-lg text-xl text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600 md:hidden"
            type="button"
            aria-label="Open navigation menu"
            aria-expanded={mobileNavOpen}
            onClick={() => setMobileNavOpen(value => !value)}
          >
            <span aria-hidden="true">☰</span>
          </button>
          <div className="flex items-center gap-3 sm:gap-5">
            <div className="relative hidden border-l-0 pl-0 sm:border-l sm:border-slate-200 sm:pl-5 md:block" ref={profileMenuRef}>
              <button
                className="grid h-10 w-10 place-items-center rounded-full transition-colors hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"
                type="button"
                aria-label="Open profile menu"
                aria-haspopup="menu"
                aria-expanded={profileOpen}
                onClick={() => setProfileOpen(value => !value)}
              >
                <img className="profile-icon h-7 w-7 object-contain dark:invert" src="/profile.svg" alt="" />
              </button>
              {profileOpen && <section
                className="absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-4 shadow-xl"
                role="menu"
                aria-label="Profile options"
              >
                <p className="m-0 text-xs font-bold text-slate-800">
                  {roles.map(role => ALL_ROLE_LABELS[role] ?? ROLE_LABELS[role] ?? role).join(', ') || 'Staff'}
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
        {mobileNavOpen && (
          <div className="fixed inset-0 z-40 md:hidden" role="presentation">
            <button
              className="absolute inset-0 h-full w-full bg-slate-900/40"
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setMobileNavOpen(false)}
            />
            <aside className="absolute right-0 top-0 flex h-full w-[288px] max-w-[85vw] flex-col justify-between overflow-y-auto overscroll-contain border-l border-slate-200 bg-white p-4 shadow-xl">
              <div className="shrink-0">
                <div className="mb-5 flex items-center justify-between border-b border-slate-200 pb-4">
                  <div className="flex items-center gap-2">
                    <BrandMark />
                    <span className="font-serif text-lg font-semibold text-slate-800">TenaLink</span>
                  </div>
                  <button
                    className="grid h-9 w-9 place-items-center rounded-lg text-xl text-slate-500 hover:bg-slate-50"
                    type="button"
                    aria-label="Close navigation menu"
                    onClick={() => setMobileNavOpen(false)}
                  >
                    ×
                  </button>
                </div>
                <p className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-[1.2px] text-slate-400">
                  Workspace
                </p>
                <nav className="mt-1 grid gap-1" aria-label="Mobile workspace">
                  {visibleItems.map(item => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setMobileNavOpen(false)}
                      className={({ isActive }) =>
                        `flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm ${isActive ? 'bg-brand-50 font-bold text-brand-700' : 'text-slate-600 hover:bg-slate-50'}`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span className="inline-flex w-[18px] shrink-0 justify-center" aria-hidden="true">
                            {item.icon.startsWith('/') ? (
                              <img className={`h-[18px] w-[18px] object-contain ${isActive ? 'sidebar-icon-active' : 'sidebar-icon'}`} src={item.icon} alt="" />
                            ) : <span className="text-lg leading-none">{item.icon}</span>}
                          </span>
                          <span>{item.label}</span>
                        </>
                      )}
                    </NavLink>
                  ))}
                </nav>
              </div>
              <div className="shrink-0 border-t border-slate-200 pt-4">
                <button
                  className="mb-3 flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-slate-600 transition-colors hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                  type="button"
                  aria-label={nightMode ? 'Switch to light mode' : 'Switch to dark mode'}
                  aria-pressed={nightMode}
                  onClick={() => setNightMode(value => !value)}
                >
                  <span className="flex items-center gap-3">
                    <span className="relative grid h-8 w-8 place-items-center overflow-hidden rounded-full border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
                      <img
                        className={`theme-sun-icon pointer-events-none absolute h-4 w-4 ${nightMode ? 'opacity-100' : 'opacity-0'}`}
                        src="/sun.svg"
                        alt=""
                        aria-hidden="true"
                      />
                      <img
                        className={`pointer-events-none absolute h-4 w-4 ${nightMode ? 'opacity-0' : 'opacity-100'}`}
                        src="/moon.svg"
                        alt=""
                        aria-hidden="true"
                      />
                    </span>
                    <span>{nightMode ? 'Bright mode' : 'Dark mode'}</span>
                  </span>
                  <span className={`relative h-6 w-11 rounded-full transition-colors ${nightMode ? 'bg-brand-600' : 'bg-slate-200 dark:bg-slate-700'}`} aria-hidden="true">
                    <span className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${nightMode ? 'translate-x-6' : 'translate-x-1'}`} />
                  </span>
                </button>
                <p className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-[1.2px] text-slate-400">Account</p>
                <div className="px-3 py-2">
                  <p className="m-0 text-sm font-bold text-slate-800">{staff?.name || 'Workspace Admin'}</p>
                  <p className="m-0 break-all text-xs text-slate-500">{staff?.email}</p>
                </div>
                <button
                  className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-rose-700 hover:bg-rose-50"
                  type="button"
                  onClick={() => { setMobileNavOpen(false); handleLogout(); }}
                >
                  <span aria-hidden="true">↪</span> Sign out
                </button>
              </div>
            </aside>
          </div>
        )}
        <main className="mx-auto max-w-screen-2xl px-4 py-6 sm:px-7 sm:py-9 xl:px-11">
          <Outlet />
        </main>
      </div>
    </div>
    </ToastProvider>
  );
}
