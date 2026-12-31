import { useMemo } from 'react';
import { Link, Navigate } from 'react-router-dom';
import DataTable from '../components/common/DataTable.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useApiResource } from '../hooks/useApiResource.js';
import { formatErrorMessage } from '../utils/formatError.js';

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

function ResourceError({ error, retry }) {
  return (
    <div className="mt-4 grid gap-1 text-[10px] leading-relaxed text-rose-700" role="alert">
      <span>{formatErrorMessage(error, 'This summary is temporarily unavailable.')}</span>
      <button
        className="w-fit p-0 text-[10px] font-bold text-brand-700 hover:underline"
        type="button"
        onClick={retry}
      >
        Retry
      </button>
    </div>
  );
}

export default function Dashboard() {
  const { roles, staff } = useAuth();
  if (roles.includes('TRANSLATOR') && !roles.includes('SUPER_ADMIN')) {
    return <Navigate to="/categories" replace />;
  }

  const canManageContent = roles.includes('CONTENT_MANAGER') || roles.includes('SUPER_ADMIN');
  const canSupportUsers = roles.includes('SUPPORT_AGENT') || roles.includes('SUPER_ADMIN');
  const content = useApiResource('/content?page=1&limit=5', { enabled: canManageContent });
  const questions = useApiResource('/questions?status=PENDING&page=1&limit=5', {
    enabled: canSupportUsers,
  });
  const categories = useApiResource('/categories/admin', {
    enabled: canManageContent,
    initialValue: [],
  });
  const languagesResource = useApiResource('/languages', { initialValue: [] });
  const languages = Array.isArray(languagesResource.data) ? languagesResource.data : [];

  const contentItems = content.data?.items ?? [];
  const pendingQuestions = questions.data?.items ?? [];
  const contentTotal = content.data?.pagination?.total ?? 0;
  const questionTotal = questions.data?.pagination?.total ?? 0;
  const categoryTotal = Array.isArray(categories.data) ? categories.data.length : 0;
  const greeting = staff?.name?.trim().split(/\s+/)[0] || 'there';

  const contentColumns = useMemo(
    () => [
      {
        key: 'title',
        label: 'Content item',
        render: item => (
          <span className="text-[11px] font-semibold text-slate-700">
            {item.translations?.[0]?.title || 'Untitled content'}
          </span>
        ),
      },
      { key: 'category', label: 'Category', render: item => item.category?.slug || 'Unassigned' },
      { key: 'status', label: 'Status', render: item => <StatusBadge status={item.status} /> },
      { key: 'updatedAt', label: 'Last updated', render: item => formatDate(item.updatedAt) },
    ],
    []
  );

  const questionColumns = useMemo(
    () => [
      {
        key: 'question',
        label: 'Question',
        render: item => (
          <span className="block max-w-[440px] overflow-hidden text-ellipsis whitespace-nowrap text-[11px] font-semibold text-slate-700">
            {item.body}
          </span>
        ),
      },
      {
        key: 'language',
        label: 'Language',
        render: item => (
          <span className="text-[10px] font-bold tracking-wide text-slate-600">
            {languages.find(l => l.code === item.langCode)?.name ?? '—'}
          </span>
        ),
      },
      { key: 'createdAt', label: 'Received', render: item => formatDate(item.createdAt) },
    ],
    [languages]
  );

  const metrics = [
    ...(canManageContent
      ? [
          {
            label: 'Content items',
            value: contentTotal,
            icon: '▤',
            tone: 'mint',
            loading: content.loading,
            error: content.error,
          },
        ]
      : []),
    ...(canManageContent
      ? [
          {
            label: 'Categories',
            value: categoryTotal,
            icon: '▦',
            tone: 'peach',
            loading: categories.loading,
            error: categories.error,
          },
        ]
      : []),
    ...(canSupportUsers
      ? [
          {
            label: 'Pending questions',
            value: questionTotal,
            icon: '✳',
            tone: 'blue',
            loading: questions.loading,
            error: questions.error,
          },
        ]
      : []),
  ];

  async function refreshAll() {
    await Promise.allSettled([content.reload(), questions.reload(), categories.reload()]);
  }

  return (
    <div>
      <div className="md:hidden">
        {metrics.length > 0 ? (
          <section className="grid grid-cols-2 items-stretch gap-3" aria-label="Workspace summary">
            {metrics.map(metric => (
              <article
                className={`flex min-h-[122px] flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm ${metric.label === 'Pending questions' ? 'col-span-2 min-h-[88px] flex-row items-center' : ''}`}
                key={metric.label}
              >
                <div className={`flex items-start justify-between gap-1 ${metric.label === 'Pending questions' ? 'flex-1' : ''}`}>
                  <span className="text-[13px] leading-5 text-slate-500">{metric.label}</span>
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg text-base ${metric.tone === 'peach' ? 'bg-orange-50 text-orange-800' : metric.tone === 'blue' ? 'bg-emerald-50 text-emerald-700' : 'bg-brand-50 text-brand-700'}`}
                    aria-hidden="true"
                  >
                    {metric.icon}
                  </span>
                </div>
                <strong className="font-serif text-[28px] font-semibold leading-none text-slate-800">
                  {metric.error ? '—' : metric.loading ? <span className="inline-block h-7 w-14 animate-pulse rounded bg-slate-100" /> : metric.value.toLocaleString()}
                </strong>
              </article>
            ))}
          </section>
        ) : (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-500">
            Your account is active. Your workspace summaries will appear here as your staff responsibilities are assigned.
          </section>
        )}

        {canManageContent && (
          <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-labelledby="mobile-recent-content-heading">
            <header className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-4">
              <h2 id="mobile-recent-content-heading" className="m-0 font-serif text-lg font-semibold leading-6 text-slate-800">Recently updated content</h2>
              <Link to="/content" className="inline-flex shrink-0 items-center gap-1 rounded px-2 py-1 text-xs font-bold text-brand-700 hover:bg-brand-50">
                View all <span aria-hidden="true">→</span>
              </Link>
            </header>
            {content.loading && contentItems.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-slate-400" role="status">Loading records…</div>
            ) : content.error && contentItems.length === 0 ? (
              <div className="p-4"><ResourceError error={content.error} retry={() => content.reload().catch(() => {})} /></div>
            ) : contentItems.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-slate-500">No content yet</div>
            ) : (
              <div className="divide-y divide-slate-200">
                {contentItems.map(item => (
                  <div className="px-4 py-4" key={item.id}>
                    <h3 className="m-0 text-[15px] font-bold leading-5 text-slate-800">{item.translations?.[0]?.title || 'Untitled content'}</h3>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <StatusBadge status={item.status} />
                      <span className="text-sm tabular-nums text-slate-400">{formatDate(item.updatedAt)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      <div className="hidden md:block">
      {metrics.length > 0 ? (
        <section
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3.5"
          aria-label="Workspace summary"
        >
          {metrics.map(metric => (
            <article
              className="flex min-h-[112px] flex-col rounded-xl border border-slate-200 bg-white p-4 sm:min-h-[130px] sm:p-[18px]"
              key={metric.label}
            >
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                <span>{metric.label}</span>
                <span
                  className={`grid h-[30px] w-[30px] place-items-center rounded-lg text-base ${metric.tone === 'peach' ? 'bg-orange-50 text-orange-800' : metric.tone === 'blue' ? 'bg-sky-50 text-sky-800' : 'bg-brand-50 text-brand-700'}`}
                  aria-hidden="true"
                >
                  {metric.icon}
                </span>
              </div>
              {metric.error ? (
                <ResourceError
                  error={metric.error}
                  retry={() =>
                    (metric.label === 'Content items'
                      ? content.reload()
                      : metric.label === 'Categories'
                        ? categories.reload()
                        : questions.reload()
                    ).catch(() => {})
                  }
                />
              ) : (
                <>
                  <strong className="mt-3 font-serif text-[27px] font-semibold leading-none text-slate-700">
                    {metric.loading ? (
                      <span className="inline-block h-6 w-14 animate-pulse rounded bg-slate-100" />
                    ) : (
                      metric.value.toLocaleString()
                    )}
                  </strong>
                </>
              )}
            </article>
          ))}
        </section>
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white p-5 text-xs leading-relaxed text-slate-500">
          Your account is active. Your workspace summaries will appear here as your staff
          responsibilities are assigned.
        </section>
      )}

      <section className="mt-5 grid gap-4">
        {canManageContent && (
          <article className="min-w-0 rounded-xl border border-slate-200 bg-white px-3 pb-1.5 pt-4 sm:px-5 sm:pt-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h2 className="m-0 max-w-[210px] font-serif text-[15px] font-medium text-slate-700 sm:max-w-none sm:text-[17px]">
                  Recently updated content
                </h2>
              </div>
              <Link
                to="/content"
                className="inline-flex shrink-0 items-center gap-1 text-[10px] font-bold text-brand-700 hover:underline sm:text-[11px]"
              >
                View all <span aria-hidden="true">→</span>
              </Link>
            </div>
            <DataTable
              columns={contentColumns}
              rows={contentItems}
              loading={content.loading}
              error={content.error}
              onRetry={() => content.reload().catch(() => {})}
              emptyTitle="No content yet"
              emptyDescription="Content records will show up here once they’re created."
            />
          </article>
        )}
        {canSupportUsers && (
          <article className="min-w-0 rounded-xl border border-slate-200 bg-white px-3 pb-1.5 pt-4 sm:px-5 sm:pt-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h2 className="m-0 max-w-[210px] font-serif text-[15px] font-medium text-slate-700 sm:max-w-none sm:text-[17px]">
                  Questions waiting for a response
                </h2>
              </div>
              <Link
                to="/questions"
                className="inline-flex shrink-0 items-center gap-1 text-[10px] font-bold text-brand-700 hover:underline sm:text-[11px]"
              >
                Open queue <span aria-hidden="true">→</span>
              </Link>
            </div>
            <DataTable
              columns={questionColumns}
              rows={pendingQuestions}
              loading={questions.loading}
              error={questions.error}
              onRetry={() => questions.reload().catch(() => {})}
              emptyTitle="You’re all caught up"
              emptyDescription="New pending questions will appear here."
            />
          </article>
        )}
      </section>

      </div>

    </div>
  );
}
