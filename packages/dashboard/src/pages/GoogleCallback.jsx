import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function GoogleCallback() {
  const navigate = useNavigate();
  const { isAuthenticated, completeGoogleLogin } = useAuth();
  const [error, setError] = useState('');
  const completionStarted = useRef(false);

  useEffect(() => {
    if (completionStarted.current) return undefined;
    completionStarted.current = true;
    let mounted = true;
    completeGoogleLogin()
      .then(() => { if (mounted) navigate('/', { replace: true }); })
      .catch(() => { if (mounted) setError('Google sign-in could not be completed. Please try again.'); });
    return () => { mounted = false; };
  }, [completeGoogleLogin, navigate]);

  if (isAuthenticated) return <Navigate to="/" replace />;
  if (error) return <Navigate to="/login?googleError=1" replace state={{ message: error }} />;

  return <main className="grid min-h-screen place-items-center bg-canvas p-6"><p className="text-sm text-slate-500" role="status">Completing Google sign-in…</p></main>;
}
