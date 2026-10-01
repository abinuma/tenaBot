import { Link, useLocation } from 'react-router-dom';
import BackIcon from '../components/common/BackIcon.jsx';

const PAGE_DETAILS = {
  content: ['Content library', 'Create, review, and publish trusted health information.'],
  questions: ['User questions', 'Review incoming questions and coordinate helpful responses.'],
  categories: ['Categories', 'Organize health information into clear topics.'],
  staff: ['Staff management', 'Manage staff accounts, roles, and workspace access.'],
  languages: ['Languages', 'Manage the languages available across TenaLink.'],
  'audit-logs': ['Audit logs', 'Review the history of important workspace activity.'],
};

export default function PlaceholderPage() {
  const { pathname } = useLocation();
  const key = pathname.slice(1);
  const [title, description] = PAGE_DETAILS[key] ?? [
    'Workspace',
    'Explore the TenaLink staff workspace.',
  ];
  return (
    <section className="mx-auto my-8 max-w-2xl rounded-2xl border border-slate-200 bg-white p-7 shadow-panel sm:p-9">
      <p className="mb-3 text-[9px] font-extrabold tracking-[1.65px] text-brand-600">WORKSPACE</p>
      <h1 className="m-0 font-serif text-3xl font-medium text-ink">{title}</h1>
      <p className="text-sm leading-relaxed text-slate-500">{description}</p>
      <div className="my-5 rounded-lg border border-amber-100 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
        This area will be available as its workflow is implemented.
      </div>
      <Link
        to="/"
        className="mt-3 inline-flex h-9 w-9 items-center justify-center rounded-full text-brand-700 hover:bg-slate-100"
        aria-label="Back to overview"
      >
        <BackIcon />
      </Link>
    </section>
  );
}
