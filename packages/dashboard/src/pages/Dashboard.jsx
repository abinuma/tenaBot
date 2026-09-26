import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import DataTable from '../components/common/DataTable.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useApiResource } from '../hooks/useApiResource.js';

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

function ResourceError({ error, retry }) {
  return <div className="resource-error" role="alert"><span>{error?.message || 'This summary is temporarily unavailable.'}</span><button type="button" onClick={retry}>Retry</button></div>;
}

export default function Dashboard() {
  const { roles, staff } = useAuth();
  const canManageContent = roles.includes('CONTENT_MANAGER') || roles.includes('SUPER_ADMIN');
  const canSupportUsers = roles.includes('SUPPORT_AGENT') || roles.includes('SUPER_ADMIN');
  const content = useApiResource('/content?page=1&limit=5', { enabled: canManageContent });
  const questions = useApiResource('/questions?status=PENDING&page=1&limit=5', { enabled: canSupportUsers });
  const categories = useApiResource('/categories/admin', { enabled: canManageContent, initialValue: [] });

  const contentItems = content.data?.content ?? [];
  const pendingQuestions = questions.data?.questions ?? [];
  const contentTotal = content.data?.pagination?.total ?? 0;
  const questionTotal = questions.data?.pagination?.total ?? 0;
  const categoryTotal = Array.isArray(categories.data) ? categories.data.length : 0;
  const greeting = staff?.name?.trim().split(/\s+/)[0] || 'there';

  const contentColumns = useMemo(() => [
    { key: 'title', label: 'Content item', render: item => <span className="table-primary">{item.translations?.[0]?.title || 'Untitled content'}</span> },
    { key: 'category', label: 'Category', render: item => item.category?.slug || 'Unassigned' },
    { key: 'status', label: 'Status', render: item => <StatusBadge status={item.status} /> },
    { key: 'updatedAt', label: 'Last updated', render: item => formatDate(item.updatedAt) },
  ], []);

  const questionColumns = useMemo(() => [
    { key: 'question', label: 'Question', render: item => <span className="table-primary question-preview">{item.body}</span> },
    { key: 'language', label: 'Language', render: item => <span className="language-code">{item.langCode?.toUpperCase() || '—'}</span> },
    { key: 'createdAt', label: 'Received', render: item => formatDate(item.createdAt) },
  ], []);

  const metrics = [
    ...(canManageContent ? [{ label: 'Content items', value: contentTotal, note: 'Across all workflow stages', icon: '▤', tone: 'mint', loading: content.loading, error: content.error }] : []),
    ...(canManageContent ? [{ label: 'Categories', value: categoryTotal, note: 'Available for organization', icon: '▦', tone: 'peach', loading: categories.loading, error: categories.error }] : []),
    ...(canSupportUsers ? [{ label: 'Pending questions', value: questionTotal, note: questionTotal === 1 ? 'Needs a response' : 'Need a response', icon: '✳', tone: 'blue', loading: questions.loading, error: questions.error }] : []),
  ];

  async function refreshAll() {
    await Promise.allSettled([content.reload(), questions.reload(), categories.reload()]);
  }

  return (
    <div className="dashboard-page">
      <section className="welcome-row">
        <div>
          <p className="eyebrow">TENALINK ADMINISTRATION</p>
          <h1>Welcome, {greeting}.<br /><span>Your work matters.</span></h1>
          <p className="welcome-copy">A shared space for the people bringing trusted, multilingual health information to more communities.</p>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
          <div className="art-card"><span className="art-spark">✳</span><span className="art-line line-long" /><span className="art-line" /><div className="art-check">✓</div></div>
          <span className="art-leaf leaf-one">✦</span><span className="art-leaf leaf-two">✧</span>
        </div>
      </section>

      <section className="overview-heading">
        <div><p className="eyebrow">YOUR WORKSPACE</p><h2>Today at TenaLink</h2></div>
        <button type="button" className="button-secondary" onClick={refreshAll}>↻ <span>Refresh overview</span></button>
      </section>

      {metrics.length > 0 ? (
        <section className="metric-grid" aria-label="Workspace summary">
          {metrics.map(metric => <article className={`metric-card metric-${metric.tone}`} key={metric.label}>
            <div className="metric-top"><span>{metric.label}</span><span className="metric-icon" aria-hidden="true">{metric.icon}</span></div>
            {metric.error ? <ResourceError error={metric.error} retry={() => (metric.label === 'Content items' ? content.reload() : metric.label === 'Categories' ? categories.reload() : questions.reload()).catch(() => {})} /> : <><strong className="metric-value">{metric.loading ? <span className="skeleton skeleton-value" /> : metric.value.toLocaleString()}</strong><span className="metric-note">{metric.note}</span></>}
          </article>)}
        </section>
      ) : <section className="welcome-permission-note">Your account is active. Your workspace summaries will appear here as your staff responsibilities are assigned.</section>}

      <section className="overview-tables">
        {canManageContent && <article className="panel-card">
          <div className="panel-heading"><div><p className="eyebrow">CONTENT WORKFLOW</p><h2>Recently updated content</h2></div><Link to="/content" className="text-link">View all <span aria-hidden="true">→</span></Link></div>
          <DataTable columns={contentColumns} rows={contentItems} loading={content.loading} error={content.error} onRetry={() => content.reload().catch(() => {})} emptyTitle="No content yet" emptyDescription="Content records will show up here once they’re created." />
        </article>}
        {canSupportUsers && <article className="panel-card">
          <div className="panel-heading"><div><p className="eyebrow">SUPPORT QUEUE</p><h2>Questions waiting for a response</h2></div><Link to="/questions" className="text-link">Open queue <span aria-hidden="true">→</span></Link></div>
          <DataTable columns={questionColumns} rows={pendingQuestions} loading={questions.loading} error={questions.error} onRetry={() => questions.reload().catch(() => {})} emptyTitle="You’re all caught up" emptyDescription="New pending questions will appear here." />
        </article>}
      </section>

      <section className="principle-banner"><span className="principle-icon" aria-hidden="true">♡</span><div><p className="principle-label">OUR SHARED PRINCIPLE</p><p className="principle-text">Clear information. Respectful support. <span>Every language matters.</span></p></div><span className="banner-decoration" aria-hidden="true">✳</span></section>
    </div>
  );
}
