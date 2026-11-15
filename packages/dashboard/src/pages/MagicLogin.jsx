import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { authApi } from '../api/client.js';

export default function MagicLogin() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const navigate = useNavigate();
  const { verifyMagicLink, isAuthenticated } = useAuth();

  const [status, setStatus] = useState('verifying'); // 'verifying' | 'success' | 'error'
  const [errorMessage, setErrorMessage] = useState('');
  const [requestEmail, setRequestEmail] = useState('');
  const [requestBusy, setRequestBusy] = useState(false);
  const [requestSent, setRequestSent] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/content', { replace: true });
      return;
    }

    if (!token) {
      setStatus('error');
      setErrorMessage('No magic login token was provided. Please open the full link shared with you.');
      return;
    }

    let isMounted = true;
    verifyMagicLink(token)
      .then(() => {
        if (!isMounted) return;
        setStatus('success');
        setTimeout(() => {
          navigate('/content', { replace: true });
        }, 1200);
      })
      .catch(err => {
        if (!isMounted) return;
        setStatus('error');
        setErrorMessage(
          err?.message || 'This login link is invalid, has expired, or has already been used.'
        );
      });

    return () => {
      isMounted = false;
    };
  }, [token, verifyMagicLink, navigate, isAuthenticated]);

  async function handleRequestNewLink(e) {
    e.preventDefault();
    if (!requestEmail.trim()) return;
    setRequestBusy(true);
    try {
      await authApi.requestMagicLink(requestEmail.trim());
      setRequestSent(true);
    } catch {
      setRequestSent(true);
    } finally {
      setRequestBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-panel sm:p-9">
        <div className="mb-8 flex items-center gap-2.5">
          <img className="h-10 w-10 shrink-0 object-contain" src="/logo.webp" alt="TenaLink" />
          <span className="font-serif text-xl font-bold tracking-tight text-ink">tenalink</span>
        </div>

        <p className="mb-2 text-[9px] font-extrabold tracking-[1.65px] text-brand-600 uppercase">
          Translator Workspace
        </p>

        {status === 'verifying' && (
          <div className="py-6 text-center">
            <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
            <h1 className="m-0 font-serif text-2xl font-medium text-ink">Signing you in…</h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              Validating your one-time magic link and preparing your 20-day translator session.
            </p>
          </div>
        )}

        {status === 'success' && (
          <div className="py-6 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-2xl text-emerald-600">
              ✓
            </div>
            <h1 className="m-0 font-serif text-2xl font-medium text-ink">Welcome back!</h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              Your 20-day persistent session is active. Redirecting to your workspace…
            </p>
          </div>
        )}

        {status === 'error' && (
          <div>
            <h1 className="m-0 font-serif text-2xl font-medium text-ink">Login Link Expired</h1>
            <p className="mt-2 text-xs leading-relaxed text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
              {errorMessage}
            </p>

            {requestSent ? (
              <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800 leading-relaxed">
                <strong>Request received!</strong>
                <p className="mt-1 m-0 text-[11px] text-emerald-700">
                  If your email is registered as an active translator, your Super Admin can generate and share a new one-time login link with you via Telegram, WhatsApp, or email.
                </p>
              </div>
            ) : (
              <form className="mt-5 grid gap-3" onSubmit={handleRequestNewLink}>
                <p className="m-0 text-xs text-slate-600">
                  Need a new login link? Enter your work email below to request one:
                </p>
                <input
                  type="email"
                  required
                  placeholder="translator@example.com"
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs text-ink outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-50"
                  value={requestEmail}
                  onChange={e => setRequestEmail(e.target.value)}
                />
                <button
                  type="submit"
                  disabled={requestBusy}
                  className="inline-flex min-h-10 w-full items-center justify-center rounded-lg bg-brand-600 px-4 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {requestBusy ? 'Submitting…' : 'Request New Magic Link'}
                </button>
              </form>
            )}

            <div className="mt-6 text-center border-t border-slate-100 pt-4">
              <Link to="/login" className="text-xs font-semibold text-brand-600 hover:underline">
                Back to sign in
              </Link>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
