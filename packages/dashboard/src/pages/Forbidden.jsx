import { Link } from 'react-router-dom';

export default function Forbidden() {
  return (
    <main className="grid min-h-screen place-items-center bg-[radial-gradient(ellipse_at_top_right,_#e3f2ed,_transparent_50%),_#f5f7fb] p-6">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-9 shadow-panel">
        <p className="mb-3 text-[9px] font-extrabold tracking-[1.65px] text-brand-600">
          ACCESS RESTRICTED
        </p>
        <h1 className="m-0 font-serif text-3xl font-medium text-ink">
          This area isn’t available to your role
        </h1>
        <p className="text-sm leading-relaxed text-slate-500">
          Your staff permissions don’t include this workspace area.
        </p>
        <Link
          className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-brand-600 px-4 text-xs font-bold text-white hover:bg-brand-700"
          to="/"
        >
          Return to overview
        </Link>
      </section>
    </main>
  );
}
