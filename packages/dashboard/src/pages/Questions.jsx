import { useMemo, useState } from 'react';
import DataTable from '../components/common/DataTable.jsx';
import Pagination from '../components/common/Pagination.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { FormField, TextAreaField } from '../components/forms/FormField.jsx';
import { apiRequest } from '../api/client.js';
import { useApiResource, usePaginatedResource } from '../hooks/useApiResource.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatErrorMessage } from '../utils/formatError.js';

// TODO: The Escalated tab was removed from this UI only; escalation data and backend logic remain.
// See `docs/README.md` (section 2.4) and `docs/plan.md`.
const STATUS_TABS = Object.freeze([
  { value: 'PENDING', label: 'Pending' },
  { value: 'ANSWERED', label: 'Answered' },
]);

function receivedAt(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function fullName(user) {
  const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim();
  return name || 'Not provided';
}

function telegramHandle(user) {
  return user?.telegramUsername ? `@${user.telegramUsername}` : 'Not provided';
}

function phoneNumber(user) {
  return user?.phoneNumber || 'Not provided';
}

function questionAge(value) {
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return 'Date unavailable';
  const hours = Math.max(0, Math.floor((Date.now() - timestamp) / 3_600_000));
  if (hours < 1) return 'Less than an hour ago';
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

function topicContext(question) {
  const parent = question.category?.parent;
  if (!parent) {
    return question.category?.translations?.find(item => item.langCode === question.langCode)?.name
      ?? question.category?.slug
      ?? '—';
  }
  return parent.translations?.find(item => item.langCode === question.langCode)?.name
    ?? parent.slug;
}

export default function Questions() {
  const { showSuccess } = useToast();
  const [status, setStatus] = useState('PENDING');
  const [selected, setSelected] = useState(null);
  const [response, setResponse] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const path = `/questions${status ? `?status=${status}` : ''}`;
  const queue = usePaginatedResource(path, { initialPage: 1, limit: 20 });
  const items = queue.data?.items ?? [];
  const pagination = queue.data?.pagination ?? {};

  function openQuestion(question) {
    setSelected(question);
    setResponse('');
    setError('');
  }
  function closeQuestion() {
    if (!busy) {
      setSelected(null);
      setResponse('');
      setError('');
    }
  }

  async function submitResponse(event) {
    event.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/questions/${selected.id}/response`, {
        method: 'POST',
        body: { body: response.trim() },
      });
      setSelected(null);
      setResponse('');
      await queue.reload();
      showSuccess('Response sent');
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setBusy(false);
    }
  }

  const columns = useMemo(() => {
    const questionColumn = {
      key: 'question',
      label: 'User question',
      render: question => (
        <>
          <span className="block max-w-xl overflow-hidden text-ellipsis whitespace-nowrap text-xs font-medium text-slate-700">
            {question.body}
          </span>
          <span className="mt-1 block text-[10px] text-slate-400">{questionAge(question.createdAt)}</span>
        </>
      ),
    };
    const actionColumn = {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: question => (
        <button
          className="text-[10px] font-bold text-brand-700 hover:underline"
          type="button"
          onClick={() => openQuestion(question)}
        >
          {question.status === 'ANSWERED' ? 'View answer' : 'Review & respond'}
        </button>
      ),
    };

    return [
      questionColumn,
      {
        key: 'status',
        label: 'Status',
        render: question => <StatusBadge status={question.status} />,
      },
      {
        key: 'createdAt',
        label: 'Received',
        render: question => (
          <span title={receivedAt(question.createdAt)}>{receivedAt(question.createdAt)}</span>
        ),
      },
      actionColumn,
    ];
  }, []);

  return (
    <div className="space-y-5">
      <div className="-mx-4 -my-6 flex flex-col gap-6 px-4 py-4 md:hidden">
        <h1 className="m-0 font-serif text-[28px] font-bold leading-[34px] tracking-[-0.25px] text-slate-800">
          Questions
        </h1>

        <div
          className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-2 shadow-sm"
          role="tablist"
          aria-label="Question status"
        >
          {STATUS_TABS.map(tab => {
            const isActive = status === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`rounded-lg px-4 py-2 text-sm transition-colors ${
                  isActive
                    ? 'bg-brand-50 font-bold text-brand-700'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
                onClick={() => {
                  setSelected(null);
                  setStatus(tab.value);
                  queue.setPage(1);
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {(error || (queue.error && items.length > 0)) && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800" role="alert">
            <span>{formatErrorMessage(error || queue.error)}</span>
            <button className="font-bold text-brand-700" type="button" onClick={() => { setError(''); queue.reload().catch(() => {}); }}>
              Retry
            </button>
          </div>
        )}

        <section
          className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm"
          role="tabpanel"
          aria-label={`${status === 'PENDING' ? 'Pending' : 'Answered'} questions`}
        >
          {queue.loading && items.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-slate-400" role="status">Loading questions…</div>
          ) : queue.error && items.length === 0 ? (
            <div className="p-4" role="alert">
              <p className="m-0 text-xs text-rose-800">{formatErrorMessage(queue.error)}</p>
              <button className="mt-2 text-xs font-bold text-brand-700" type="button" onClick={() => queue.reload().catch(() => {})}>Try again</button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-8 text-center">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-slate-100 text-xl text-slate-400" aria-hidden="true">✓</span>
              <p className="m-0 text-[15px] font-bold text-slate-800">
                {status === 'PENDING' ? 'You’re all caught up' : 'No answered questions yet'}
              </p>
              <p className="m-0 text-[13px] text-slate-600">
                {status === 'PENDING' ? 'New pending questions will appear here.' : 'Questions you review and respond to will appear here.'}
              </p>
            </div>
          ) : (
            <>
              <div className="border-b border-slate-200 px-4 py-2 text-[12px] font-bold uppercase tracking-[0.6px] text-slate-400">
                User question
              </div>
              <div className="divide-y divide-slate-200">
                {items.map(question => (
                  <article className="flex flex-col gap-3 p-4" key={question.id}>
                    <div className="flex flex-col gap-1">
                      <h2 className="m-0 line-clamp-2 text-[15px] font-bold leading-5 text-slate-800">
                        {question.body}
                      </h2>
                      <p className="m-0 text-[13px] text-slate-400">{questionAge(question.createdAt)}</p>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge status={question.status} />
                      <span className="text-[13px] tabular-nums text-slate-600">{receivedAt(question.createdAt)}</span>
                    </div>
                    <div className="flex items-center justify-end border-t border-slate-200 pt-2">
                      <button
                        className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-bold text-brand-700 hover:bg-brand-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"
                        type="button"
                        onClick={() => openQuestion(question)}
                      >
                        {question.status === 'ANSWERED' ? 'View answer' : 'Review & respond'} <span aria-hidden="true">→</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
          {(pagination.total ?? 0) > (pagination.limit ?? 20) && (
            <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3">
              <p className="m-0 text-[13px] text-slate-600">
                Showing <strong className="font-bold text-slate-800">{((pagination.page ?? queue.page) - 1) * (pagination.limit ?? 20) + 1}–{Math.min((pagination.page ?? queue.page) * (pagination.limit ?? 20), pagination.total ?? 0)}</strong>{' '}of <strong className="font-bold text-slate-800">{pagination.total}</strong> questions
              </p>
              <div className="flex items-center justify-between gap-2">
                <button
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-lg text-slate-400 disabled:cursor-not-allowed disabled:opacity-50"
                  type="button"
                  aria-label="Previous page"
                  disabled={(pagination.page ?? queue.page) <= 1}
                  onClick={() => queue.setPage(Math.max(1, (pagination.page ?? queue.page) - 1))}
                >
                  ‹
                </button>
                <span className="text-[12px] font-bold tabular-nums text-slate-800">{pagination.page ?? queue.page} / {pagination.totalPages ?? Math.ceil((pagination.total ?? 0) / (pagination.limit ?? 20))}</span>
                <button
                  className="inline-flex h-10 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-[12px] font-bold text-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  type="button"
                  aria-label="Next page"
                  disabled={(pagination.page ?? queue.page) >= (pagination.totalPages ?? Math.ceil((pagination.total ?? 0) / (pagination.limit ?? 20)))}
                  onClick={() => queue.setPage(Math.min(pagination.totalPages ?? 1, (pagination.page ?? queue.page) + 1))}
                >
                  Next <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      <div className="hidden md:block">
      <header className="space-y-3">
        <h1 className="m-0 font-serif text-3xl font-medium text-ink">Questions</h1>
        <div
          className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1"
          role="tablist"
          aria-label="Question status"
        >
          {STATUS_TABS.map(tab => {
            const isActive = status === tab.value;
            return (
              <button
                key={tab.value || 'all'}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                  isActive
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-slate-500 hover:bg-slate-50 hover:text-brand-700'
                }`}
                onClick={() => {
                  setSelected(null);
                  setStatus(tab.value);
                  queue.setPage(1);
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {(error || (queue.error && items.length > 0)) && (
        <div
          className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
          role="alert"
        >
          <span>{formatErrorMessage(error || queue.error)}</span>
          <button
            className="font-bold text-brand-700"
            type="button"
            onClick={() => {
              setError('');
              queue.reload().catch(() => {});
            }}
          >
            Retry
          </button>
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-3 sm:p-5">
        <DataTable
          columns={columns}
          rows={items}
          loading={queue.loading}
          error={queue.error}
          onRetry={() => queue.reload().catch(() => {})}
          emptyTitle={
            status === 'PENDING'
              ? 'You’re all caught up'
              : status === 'ANSWERED'
                ? 'No answered questions yet'
                : 'No questions found'
          }
          emptyDescription={
            status === 'PENDING'
              ? 'New pending questions will appear here.'
              : status === 'ANSWERED'
                ? 'Answered questions and their responses will remain available here.'
                : 'There are no questions with this status.'
          }
        />
        <Pagination
          page={pagination.page ?? queue.page}
          limit={pagination.limit ?? 20}
          total={pagination.total ?? 0}
          totalPages={pagination.totalPages ?? 0}
          onPageChange={queue.setPage}
          label="questions"
        />
      </section>
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/40 p-4"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget) closeQuestion();
          }}
        >
          <section
            className="my-6 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7"
            role="dialog"
            aria-modal="true"
            aria-labelledby="question-dialog-title"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="mb-1 text-[9px] font-extrabold tracking-[1.5px] text-brand-600">
                  {questionAge(selected.createdAt)}
                </p>
                <h2
                  id="question-dialog-title"
                  className="m-0 font-serif text-xl font-medium text-slate-700"
                >
                  {selected.status === 'ANSWERED' ? 'Answered question' : 'User question'}
                </h2>
              </div>
              <button
                className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100"
                type="button"
                onClick={closeQuestion}
                aria-label="Close question"
              >
                ✕
              </button>
            </div>
            <div className="mt-5 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-2">
              <div>
                <p className="m-0 text-[9px] font-bold uppercase tracking-wider text-slate-400">Full name</p>
                <p className="m-0 mt-0.5 text-slate-700">{fullName(selected.user)}</p>
              </div>
              <div>
                <p className="m-0 text-[9px] font-bold uppercase tracking-wider text-slate-400">Telegram username</p>
                {selected.user?.telegramUsername ? (
                  <a
                    className="mt-0.5 inline-block text-brand-700 hover:underline"
                    href={`https://t.me/${selected.user.telegramUsername.replace(/^@/, '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {telegramHandle(selected.user)}
                  </a>
                ) : (
                  <p className="m-0 mt-0.5 text-slate-700">Not provided</p>
                )}
              </div>
              <div>
                <p className="m-0 text-[9px] font-bold uppercase tracking-wider text-slate-400">Phone number</p>
                <p className="m-0 mt-0.5 text-slate-700">{phoneNumber(selected.user)}</p>
              </div>
              <div>
                <p className="m-0 text-[9px] font-bold uppercase tracking-wider text-slate-400">Submitted</p>
                <p className="m-0 mt-0.5 text-slate-700">{receivedAt(selected.createdAt)}</p>
              </div>
            </div>
            <blockquote className="my-5 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">
              {selected.body}
            </blockquote>
            {selected.category && <p className="-mt-2 mb-5 text-xs text-slate-500">Topic: {topicContext(selected)}</p>}
            {selected.responses?.length > 0 && (
              <div className="mb-5 space-y-3">
                <h3 className="m-0 text-xs font-bold text-slate-600">
                  {selected.status === 'ANSWERED' ? 'Admin response' : 'Previous responses'}
                </h3>
                {selected.responses.map(item => (
                  <article className="rounded-lg border border-slate-200 p-3" key={item.id}>
                    <p className="m-0 whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                      {item.body}
                    </p>
                    <time className="mt-2 block text-[10px] text-slate-400">
                      {receivedAt(item.createdAt)}
                    </time>
                  </article>
                ))}
              </div>
            )}
            {selected.status !== 'ANSWERED' ? (
              <form className="grid gap-3" onSubmit={submitResponse}>
                <TextAreaField
                  id="question-response"
                  label="Your response"
                  required
                  minLength={1}
                  maxLength={10000}
                  rows={6}
                  value={response}
                  onChange={event => setResponse(event.target.value)}
                />
                {error && (
                  <p className="m-0 text-xs text-rose-700" role="alert">
                    {error}
                  </p>
                )}
                <div className="flex justify-end gap-2">
                  <button
                    className="rounded-lg border border-slate-200 px-4 py-2 text-xs"
                    type="button"
                    onClick={closeQuestion}
                    disabled={busy}
                  >
                    Cancel
                  </button>
                  <button
                    className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
                    type="submit"
                    disabled={busy}
                  >
                    {busy ? 'Sending…' : 'Send response'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-3 text-xs text-emerald-900">
                This question has already been answered.
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
