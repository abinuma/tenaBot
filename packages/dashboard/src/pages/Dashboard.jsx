import { useMemo } from 'react';
import { Link } from 'react-router-dom';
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
            {languages.find(l => l.code === item.langCode)?.name ?? item.langCode ?? '—'}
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
            note: 'Across all workflow stages',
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
            note: 'Available for organization',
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
            note: questionTotal === 1 ? 'Needs a response' : 'Need a response',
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
      <section className="relative flex min-h-[235px] items-center overflow-hidden rounded-[18px] bg-brand-50 px-6 py-8 sm:min-h-[248px] sm:px-11 sm:py-10">
        <div>
          <p className="mb-3 text-[9px] font-extrabold tracking-[1.65px] text-brand-600">
            TENALINK ADMINISTRATION
          </p>
          <h1 className="m-0 font-serif text-[32px] font-medium leading-[1.11] tracking-tight text-ink sm:text-[43px]">
            Welcome, {greeting}.<br />
            <span className="text-brand-600">Your work matters.</span>
          </h1>
          <p className="mt-3.5 max-w-[430px] text-xs leading-relaxed text-slate-600">
            A shared space for the people bringing trusted, multilingual health information to more
            communities.
          </p>
        </div>
        <div
          className="pointer-events-none absolute -right-40 top-0 h-full w-[340px] opacity-30 sm:right-0 sm:opacity-80"
          aria-hidden="true"
        >
          <div className="absolute left-2.5 top-7 h-[185px] w-[310px] rotate-[-25deg] rounded-[50%] border border-brand-100" />
          <div className="absolute left-[42px] top-[54px] h-[145px] w-[245px] rotate-[-25deg] rounded-[50%] border border-brand-100" />
          <div className="absolute left-[118px] top-[50px] h-[139px] w-[111px] rotate-[7deg] rounded-xl bg-white p-4 shadow-xl">
            <span className="mb-4 block h-1.5 w-8 rounded-full bg-brand-600" />
            <span className="mb-2 block h-1 w-20 rounded-full bg-slate-100" />
            <span className="block h-1 w-14 rounded-full bg-slate-100" />
            <div className="absolute -right-3 bottom-5 grid h-8 w-8 place-items-center rounded-full border-4 border-brand-50 bg-brand-500 text-xs text-white">
              ✓
            </div>
          </div>
        </div>
      </section>

      <section className="mb-4 mt-7 flex items-end justify-between gap-3 sm:mb-5 sm:mt-9">
        <div>
          <p className="mb-1.5 text-[9px] font-extrabold tracking-[1.65px] text-brand-600">
            YOUR WORKSPACE
          </p>
          <h2 className="m-0 font-serif text-xl font-medium tracking-tight text-slate-700 sm:text-[22px]">
            Today at TenaLink
          </h2>
        </div>
        <button
          type="button"
          className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-600 hover:border-brand-100 hover:bg-brand-50/40 hover:text-brand-700 sm:px-3"
          onClick={refreshAll}
        >
          ↻ <span className="hidden sm:inline">Refresh overview</span>
        </button>
      </section>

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
                  <span className="mt-1.5 text-[10px] text-slate-400">{metric.note}</span>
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
                <p className="mb-1 text-[9px] font-extrabold tracking-[1.5px] text-brand-600">
                  CONTENT WORKFLOW
                </p>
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
                <p className="mb-1 text-[9px] font-extrabold tracking-[1.5px] text-brand-600">
                  SUPPORT QUEUE
                </p>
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

      <section className="relative mt-5 flex min-h-[91px] items-center gap-4 overflow-hidden rounded-xl border border-slate-200 bg-white px-5 py-4">
        <span
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-orange-50 text-xl text-orange-800"
          aria-hidden="true"
        >
          ♡
        </span>
        <div>
          <p className="mb-1.5 text-[8px] font-extrabold tracking-[1.3px] text-amber-900/60">
            OUR SHARED PRINCIPLE
          </p>
          <p className="m-0 max-w-[265px] font-serif text-[13px] leading-relaxed text-slate-700 sm:max-w-none sm:text-[15px]">
            Clear information. Respectful support.{' '}
            <span className="text-brand-600">Every language matters.</span>
          </p>
        </div>
        <span
          className="pointer-events-none absolute right-7 text-6xl text-emerald-50"
          aria-hidden="true"
        >
          ✳
        </span>
      </section>
    </div>
  );
}
