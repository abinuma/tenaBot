import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function AccountSetup() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { isAuthenticated, completeAccountSetup } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (isAuthenticated) return <Navigate to="/" replace />;

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await completeAccountSetup({ token, password, confirmPassword });
      navigate('/', { replace: true });
    } catch (setupError) {
      setError(setupError.message || 'This setup link is invalid or expired.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-canvas p-6">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-panel sm:p-9">
        <div className="mb-8 flex items-center gap-2.5">
          <img className="h-10 w-10 shrink-0 object-contain" src="/logo.webp" alt="TenaLink" />
          <span className="font-serif text-xl font-bold tracking-tight text-ink">tenalink</span>
        </div>
        <p className="mb-2 text-[9px] font-extrabold tracking-[1.65px] text-brand-600 uppercase">STAFF ACCOUNT</p>
        <h1 className="m-0 font-serif text-3xl font-medium text-ink">Create your password</h1>
        <p className="text-sm leading-relaxed text-slate-500">Choose a password to activate your staff account.</p>
        {!token ? (
          <p className="mt-5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800" role="alert">This setup link is missing. Request a new setup link from the sign-in page.</p>
        ) : (
          <form className="mt-6 grid gap-2" onSubmit={submit}>
            <label className="mt-2 text-[11px] font-bold text-slate-700" htmlFor="new-password">Password</label>
            <input className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm text-ink outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-50" id="new-password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={password} onChange={event => setPassword(event.target.value)} />
            <label className="mt-2 text-[11px] font-bold text-slate-700" htmlFor="confirm-password">Confirm password</label>
            <input className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm text-ink outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-50" id="confirm-password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} />
            {error && <p className="my-1 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800" role="alert">{error}</p>}
            <button className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-brand-600 px-4 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-70" type="submit" disabled={busy}>
              {busy ? 'Setting up…' : 'Set password and continue'}
            </button>
          </form>
        )}
        <div className="mt-5 text-center"><Link to="/login" className="text-xs font-semibold text-brand-600 hover:underline">Back to sign in</Link></div>
      </section>
    </main>
  );
}
