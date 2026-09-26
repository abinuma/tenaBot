import { Link, useLocation } from 'react-router-dom';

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
  const [title, description] = PAGE_DETAILS[key] ?? ['Workspace', 'Explore the TenaLink staff workspace.'];
  return <section className="placeholder-page"><p className="eyebrow">WORKSPACE</p><h1>{title}</h1><p>{description}</p><div className="placeholder-note">This area will be available as its workflow is implemented.</div><Link to="/" className="text-link">← Back to overview</Link></section>;
}
