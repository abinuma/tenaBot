import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { authApi } from '../api/client.js';
import BackIcon from '../components/common/BackIcon.jsx';

export default function Login() {
  const { isAuthenticated, login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('admin'); // 'admin' | 'translator'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Translator request link state
  const [translatorEmail, setTranslatorEmail] = useState('');
  const [requestBusy, setRequestBusy] = useState(false);
  const [requestSuccess, setRequestSuccess] = useState(false);

  const returnTo = location.state?.from?.pathname || '/';

  if (isAuthenticated) return <Navigate to={returnTo} replace />;

  async function handleAdminSubmit(event) {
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

  async function handleTranslatorRequest(event) {
    event.preventDefault();
    setError('');
    setRequestBusy(true);
    try {
      await authApi.requestMagicLink(translatorEmail.trim());
      setRequestSuccess(true);
    } catch (err) {
      setError(err.message || 'Could not register request. Please try again.');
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

        {/* Tab switch between Super Admin & Translator */}
        <div className="mt-5 grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-50/70 p-1">
          <button
            type="button"
            className={`rounded-lg py-2 text-xs font-bold transition-all ${
              activeTab === 'admin'
                ? 'bg-white text-ink shadow-sm'
                : 'text-slate-500 hover:text-ink'
            }`}
            onClick={() => {
              setActiveTab('admin');
              setError('');
            }}
          >
            Super Admin
          </button>
          <button
            type="button"
            className={`rounded-lg py-2 text-xs font-bold transition-all ${
              activeTab === 'translator'
                ? 'bg-white text-brand-700 shadow-sm'
                : 'text-slate-500 hover:text-ink'
            }`}
            onClick={() => {
              setActiveTab('translator');
              setError('');
            }}
          >
            Translator (Magic Link)
          </button>
        </div>

        {activeTab === 'admin' ? (
          <form className="mt-4 grid gap-2" onSubmit={handleAdminSubmit}>
            <label className="mt-2 text-[11px] font-bold text-slate-700" htmlFor="email">
              Admin email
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
              {submitting ? 'Signing in…' : 'Sign in as Super Admin'}
            </button>
          </form>
        ) : (
          <div className="mt-4">
            <p className="m-0 text-xs text-slate-600 leading-relaxed">
              Translators log in passwordless with a secure, one-time magic link. Sessions persist for <strong>20 days</strong>.
            </p>

            {requestSuccess ? (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800 leading-relaxed">
                <strong>✓ Request registered!</strong>
                <p className="mt-1.5 m-0 text-[11px] text-emerald-700">
                  If an active translator account matches <strong>{translatorEmail}</strong>, your Super Admin can copy and share your fresh 24-hour login link via Telegram, WhatsApp, or email.
                </p>
                <button
                  type="button"
                  className="mt-3 text-xs font-bold text-brand-700 underline"
                  onClick={() => {
                    setRequestSuccess(false);
                    setTranslatorEmail('');
                  }}
                >
                  Request another link
                </button>
              </div>
            ) : (
              <form className="mt-3 grid gap-2" onSubmit={handleTranslatorRequest}>
                <label className="text-[11px] font-bold text-slate-700" htmlFor="translator-email">
                  Translator work email
                </label>
                <input
                  className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm text-ink outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-50"
                  id="translator-email"
                  name="translatorEmail"
                  type="email"
                  required
                  placeholder="translator@example.com"
                  maxLength={254}
                  value={translatorEmail}
                  onChange={event => setTranslatorEmail(event.target.value)}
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
                  className="mt-2 inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-lg border-0 bg-brand-600 px-4 text-xs font-bold text-white hover:bg-brand-700 disabled:cursor-wait disabled:opacity-70"
                  type="submit"
                  disabled={requestBusy}
                >
                  {requestBusy ? 'Submitting request…' : 'Request Magic Login Link'}
                </button>
                <p className="mt-2 text-center text-[10px] text-slate-500">
                  Already have a magic link? Open the link directly from your messages to sign in instantly.
                </p>
              </form>
            )}
          </div>
        )}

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
    </main>
  );
}
