import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { authApi } from '../api/client.js';
import BackIcon from '../components/common/BackIcon.jsx';

export default function Login() {
  const { isAuthenticated, login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Request login link modal state
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [requestEmail, setRequestEmail] = useState('');
  const [requestBusy, setRequestBusy] = useState(false);
  const [requestSuccess, setRequestSuccess] = useState(false);
  const [requestError, setRequestError] = useState('');

  const returnTo = location.state?.from?.pathname || '/';

  if (isAuthenticated) return <Navigate to={returnTo} replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login({ email, password });
      navigate(returnTo, { replace: true });
    } catch (loginError) {
      setError(loginError.message || 'Sign-in failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRequestLoginLink(event) {
    event.preventDefault();
    setRequestError('');
    setRequestBusy(true);
    try {
      await authApi.requestMagicLink(requestEmail.trim());
      setRequestSuccess(true);
    } catch (err) {
      setRequestError(err.message || 'Could not register request. Please try again.');
    } finally {
      setRequestBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-canvas p-6">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-panel sm:p-9">
        <div className="mb-8 flex items-center gap-2.5">
          <img className="h-10 w-10 shrink-0 object-contain" src="/logo.webp" alt="TenaLink" />
          <span className="font-serif text-xl font-bold tracking-tight text-ink">tenalink</span>
        </div>

        <p className="mb-2 text-[9px] font-extrabold tracking-[1.65px] text-brand-600 uppercase">
          STAFF CONSOLE
        </p>
        <h1 className="m-0 font-serif text-3xl font-medium text-ink">Welcome back</h1>
        <p className="text-sm leading-relaxed text-slate-500">
          Sign in to continue to the TenaLink workspace.
        </p>

        <form className="mt-6 grid gap-2" onSubmit={handleSubmit}>
          <label className="mt-2 text-[11px] font-bold text-slate-700" htmlFor="email">
            Work email
          </label>
          <input
            className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm text-ink outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-50"
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            required
            maxLength={254}
            value={email}
            onChange={event => setEmail(event.target.value)}
          />
          <label className="mt-2 text-[11px] font-bold text-slate-700" htmlFor="password">
            Password
          </label>
          <input
            className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm text-ink outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-50"
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            maxLength={128}
            value={password}
            onChange={event => setPassword(event.target.value)}
          />
          {error && (
            <p
              className="my-1 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs leading-relaxed text-rose-800"
              role="alert"
            >
              {error}
            </p>
          )}
          <button
            className="mt-3 inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-lg border-0 bg-brand-600 px-4 text-xs font-bold text-white hover:bg-brand-700 disabled:cursor-wait disabled:opacity-70"
            type="submit"
            disabled={submitting}
          >
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        {/* Bottom link: forgot password? request login link */}
        <div className="mt-5 text-center">
          <p className="m-0 text-xs text-slate-500">
            Forgot password?{' '}
            <button
              type="button"
              className="font-semibold text-brand-700 hover:underline"
              onClick={() => {
                setRequestModalOpen(true);
                setRequestSuccess(false);
                setRequestError('');
              }}
            >
              Request login link
            </button>
          </p>
        </div>

        <p className="mt-6 text-center text-[11px] text-slate-500">
          <Link
            className="inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-slate-100"
            to="/"
            aria-label="Back to overview"
          >
            <BackIcon />
          </Link>
        </p>
      </section>

      {/* Request Login Link Modal */}
      {requestModalOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"
          role="presentation"
          onMouseDown={e => {
            if (e.target === e.currentTarget && !requestBusy) setRequestModalOpen(false);
          }}
        >
          <section
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="request-link-title"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 id="request-link-title" className="m-0 font-serif text-xl font-medium text-ink">
                Request Login Link
              </h2>
              <button
                type="button"
                className="text-slate-400 hover:text-slate-600 text-lg font-bold"
                onClick={() => setRequestModalOpen(false)}
              >
                ✕
              </button>
            </div>

            {requestSuccess ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800 leading-relaxed">
                  <strong>✓ Request registered!</strong>
                  <p className="mt-1.5 m-0 text-[11px] text-emerald-700">
                    If an active translator account matches <strong>{requestEmail}</strong>, your Super Admin can copy and share your 24-hour login link with you via Telegram, WhatsApp, or email.
                  </p>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700"
                    onClick={() => setRequestModalOpen(false)}
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form className="mt-4 grid gap-3" onSubmit={handleRequestLoginLink}>
                <p className="m-0 text-xs text-slate-600 leading-relaxed">
                  Enter your work email address below to request a one-time login link.
                </p>
                <input
                  type="email"
                  required
                  placeholder="translator@example.com"
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs text-ink outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-50"
                  value={requestEmail}
                  onChange={e => setRequestEmail(e.target.value)}
                />
                {requestError && (
                  <p className="m-0 text-xs text-rose-700" role="alert">
                    {requestError}
                  </p>
                )}
                <div className="mt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    onClick={() => setRequestModalOpen(false)}
                    disabled={requestBusy}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-60"
                    disabled={requestBusy}
                  >
                    {requestBusy ? 'Submitting…' : 'Request login link'}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
