import { Link } from 'react-router-dom';

export default function Login() {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand"><span className="brand-mark">T</span><span className="brand-name">tenalink</span></div>
        <p className="eyebrow">STAFF CONSOLE</p><h1>Welcome back</h1>
        <p className="auth-copy">Sign in to continue to the TenaLink workspace.</p>
        <div className="auth-notice">Staff sign-in is being connected. Please return to the workspace later.</div>
        <Link className="button-primary" to="/">Back to overview</Link>
      </section>
    </main>
  );
}
