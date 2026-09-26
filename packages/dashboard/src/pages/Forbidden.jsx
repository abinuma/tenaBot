import { Link } from 'react-router-dom';

export default function Forbidden() {
  return <main className="auth-page"><section className="auth-card"><p className="eyebrow">ACCESS RESTRICTED</p><h1>This area isn’t available to your role</h1><p className="auth-copy">Your staff permissions don’t include this workspace area.</p><Link className="button-primary" to="/">Return to overview</Link></section></main>;
}
