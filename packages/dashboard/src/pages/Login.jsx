import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import BackIcon from '../components/common/BackIcon.jsx';

export default function Login() {
  const { isAuthenticated, login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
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

  return (
    <main className="grid min-h-screen place-items-center bg-[radial-gradient(ellipse_at_top_right,_#e3f2ed,_transparent_50%),_#f5f7fb] p-6">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-panel sm:p-9">
        <div className="mb-10 flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-[13px] bg-brand-600 font-serif text-2xl font-semibold text-white">
            T
          </span>
          <span className="font-serif text-xl font-bold tracking-tight text-ink">tenalink</span>
        </div>
        <p className="mb-3 text-[9px] font-extrabold tracking-[1.65px] text-brand-600">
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
        <p className="mt-4 text-center text-[11px] text-slate-500">
          <Link className="inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-slate-100" to="/" aria-label="Back to overview">
            <BackIcon />
          </Link>
        </p>
      </section>
    </main>
  );
}
