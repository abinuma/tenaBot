import { useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { authApi } from '../api/client.js';

export default function Login() {
  const { isAuthenticated, login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [stage, setStage] = useState('email');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState(searchParams.has('googleError') ? 'Google sign-in failed. Use an active staff account or try again.' : '');
  const [submitting, setSubmitting] = useState(false);
  const returnTo = location.state?.from?.pathname || '/';

  if (isAuthenticated) return <Navigate to={returnTo} replace />;

  async function handleEmail(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      await authApi.beginLogin(email.trim());
      setStage('password');
      setNotice('If this account needs initial setup, a one-time password setup link was sent to its registered email. Otherwise, enter your password below.');
    } catch (requestError) {
      setError(requestError.message || 'Could not continue. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePassword(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate(returnTo, { replace: true });
    } catch (loginError) {
      setError(loginError.message || 'Sign-in failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-canvas p-6">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-panel sm:p-9">
        <div className="mb-8 flex items-center gap-2.5">
          <img className="h-10 w-10 shrink-0 object-contain" src="/logo.webp" alt="TenaLink" />
          <span className="font-serif text-xl font-bold tracking-tight text-ink">tenalink</span>
        </div>
        <p className="mb-2 text-[9px] font-extrabold tracking-[1.65px] text-brand-600 uppercase">STAFF CONSOLE</p>
        <h1 className="m-0 font-serif text-3xl font-medium text-ink">Welcome back</h1>
        <p className="text-sm leading-relaxed text-slate-500">Sign in to continue to the TenaLink workspace.</p>

        <button
          className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          type="button"
          onClick={() => authApi.startGoogleLogin()}
          disabled={submitting}
        >
          <span aria-hidden="true" className="text-base font-bold text-brand-600">G</span>
          Continue with Google
        </button>
        <div className="my-5 flex items-center gap-3 text-[10px] text-slate-400"><span className="h-px flex-1 bg-slate-200" />OR USE EMAIL<span className="h-px flex-1 bg-slate-200" /></div>

        {stage === 'email' ? (
          <form className="grid gap-2" onSubmit={handleEmail}>
            <label className="mt-2 text-[11px] font-bold text-slate-700" htmlFor="email">Work email</label>
            <input className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm text-ink outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-50" id="email" name="email" type="email" autoComplete="username" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} />
            {error && <p className="my-1 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800" role="alert">{error}</p>}
            <button className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-lg border-0 bg-brand-600 px-4 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-70" type="submit" disabled={submitting}>
              {submitting ? 'Checking…' : 'Continue'}
            </button>
          </form>
        ) : (
          <form className="grid gap-2" onSubmit={handlePassword}>
            <p className="m-0 text-xs text-slate-500">{email}</p>
            {notice && <p className="my-1 rounded-lg border border-brand-100 bg-brand-50 p-3 text-xs leading-relaxed text-brand-800" role="status">{notice}</p>}
            <label className="mt-2 text-[11px] font-bold text-slate-700" htmlFor="password">Password</label>
            <input className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm text-ink outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-50" id="password" name="password" type="password" autoComplete="current-password" required maxLength={128} value={password} onChange={event => setPassword(event.target.value)} />
            {error && <p className="my-1 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800" role="alert">{error}</p>}
            <button className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-lg border-0 bg-brand-600 px-4 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-70" type="submit" disabled={submitting}>
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
            <button className="mt-2 text-xs font-semibold text-brand-700 hover:underline" type="button" onClick={() => { setStage('email'); setPassword(''); setError(''); setNotice(''); }}>Use a different email</button>
          </form>
        )}
      </section>
    </main>
  );
}
