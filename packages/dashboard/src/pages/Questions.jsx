import { useMemo, useState } from 'react';
import DataTable from '../components/common/DataTable.jsx';
import Pagination from '../components/common/Pagination.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { FormField, TextAreaField } from '../components/forms/FormField.jsx';
import { apiRequest } from '../api/client.js';
import { useApiResource, usePaginatedResource } from '../hooks/useApiResource.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatErrorMessage } from '../utils/formatError.js';

function receivedAt(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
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
  const disclaimerResource = useApiResource('/questions/disclaimer');
  const languagesResource = useApiResource('/languages');
  const languages = Array.isArray(languagesResource.data) ? languagesResource.data : [];
  const items = queue.data?.items ?? [];
  const pagination = queue.data?.pagination ?? {};
  const disclaimer = disclaimerResource.data?.disclaimer;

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
    if (!selected || !disclaimer) return;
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

  const columns = useMemo(
    () => [
      {
        key: 'question',
        label: 'User question',
        render: question => (
          <>
            <span className="block max-w-xl overflow-hidden text-ellipsis whitespace-nowrap text-xs font-medium text-slate-700">
              {question.body}
            </span>
            <span className="mt-1 block text-[10px] text-slate-400">
              {(languages.find(l => l.code === question.langCode)?.name ?? question.langCode)} · {questionAge(question.createdAt)}
            </span>
          </>
        ),
      },
      {
        key: 'topic',
        label: 'Topic context',
        render: question => <span className="text-xs text-slate-600">{topicContext(question)}</span>,
      },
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
      {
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
      },
    ],
    []
  );

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="m-0 font-serif text-3xl font-medium text-ink">Questions</h1>
        </div>
        <label className="grid gap-1.5 text-[10px] font-bold text-slate-600">
          Queue status
          <select
            className="min-h-10 min-w-40 rounded-lg border border-slate-200 bg-white px-3 text-xs"
            value={status}
            onChange={event => {
              setStatus(event.target.value);
              queue.setPage(1);
            }}
          >
            <option value="PENDING">Pending</option>
            <option value="ESCALATED">Escalated</option>
            <option value="ANSWERED">Answered</option>
            <option value="">All statuses</option>
          </select>
        </label>
      </header>

      {disclaimerResource.error && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
          role="alert"
        >
          <span>
            Could not load the configured health disclaimer. Response forms are disabled until it
            loads.
          </span>
          <button
            className="font-bold text-brand-700"
            type="button"
            onClick={() => disclaimerResource.reload().catch(() => {})}
          >
            Retry
          </button>
        </div>
      )}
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
        <div className="mb-3 flex items-center justify-between">
          <p className="m-0 text-xs text-slate-500">
            {pagination.total ?? 0} question{pagination.total === 1 ? '' : 's'} in this queue
          </p>
          <span className="text-[10px] text-slate-400">Sorted oldest first</span>
        </div>
        <DataTable
          columns={columns}
          rows={items}
          loading={queue.loading}
          error={queue.error}
          onRetry={() => queue.reload().catch(() => {})}
          emptyTitle={status === 'PENDING' ? 'You’re all caught up' : 'No questions found'}
          emptyDescription={
            status === 'PENDING'
              ? 'New pending questions will appear here.'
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
                  {(languages.find(l => l.code === selected.langCode)?.name ?? selected.langCode)} · {questionAge(selected.createdAt)}
                </p>
                <h2
                  id="question-dialog-title"
                  className="m-0 font-serif text-xl font-medium text-slate-700"
                >
                  User question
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
            <blockquote className="my-5 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">
              {selected.body}
            </blockquote>
            {selected.category && <p className="-mt-2 mb-5 text-xs text-slate-500">Topic: {topicContext(selected)}</p>}
            {selected.responses?.length > 0 && (
              <div className="mb-5 space-y-3">
                <h3 className="m-0 text-xs font-bold text-slate-600">Previous responses</h3>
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
                  hint="The server will append the health disclaimer to the message sent to the user."
                />
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5">
                  <p className="mb-1.5 text-[9px] font-extrabold tracking-[1.2px] text-amber-900">
                    DISCLAIMER THAT WILL BE APPENDED
                  </p>
                  {disclaimerResource.loading ? (
                    <p className="m-0 text-xs text-amber-900/70">Loading configured disclaimer…</p>
                  ) : disclaimer ? (
                    <p className="m-0 whitespace-pre-wrap text-xs leading-relaxed text-amber-950">
                      {disclaimer}
                    </p>
                  ) : (
                    <p className="m-0 text-xs text-rose-800">
                      Configured disclaimer unavailable. Retry loading it before responding.
                    </p>
                  )}
                </div>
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
                    disabled={busy || !disclaimer}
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
