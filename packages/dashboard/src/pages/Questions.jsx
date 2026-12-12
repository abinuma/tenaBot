import { useMemo, useState } from 'react';
import DataTable from '../components/common/DataTable.jsx';
import Pagination from '../components/common/Pagination.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { FormField, TextAreaField } from '../components/forms/FormField.jsx';
import { apiRequest } from '../api/client.js';
import { useApiResource, usePaginatedResource } from '../hooks/useApiResource.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatErrorMessage } from '../utils/formatError.js';

const STATUS_TABS = Object.freeze([
  { value: 'PENDING', label: 'Pending' },
  { value: 'ANSWERED', label: 'Answered' },
  { value: 'ESCALATED', label: 'Escalated' },
  { value: '', label: 'All' },
]);

function receivedAt(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function latestResponse(question) {
  const responses = question?.responses ?? [];
  return responses.length > 0 ? responses[responses.length - 1] : null;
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

function telegramUserId(question) {
  return question?.user?.telegramUserId ?? question?.user?.telegramChatId ?? 'Not provided';
}

function UserDetails({ question }) {
  return (
    <div className="space-y-0.5 text-xs">
      <span className="block font-medium text-slate-700">{fullName(question.user)}</span>
      <span className="block text-[10px] text-slate-500">{telegramHandle(question.user)}</span>
      <span className="block text-[10px] text-slate-500">ID: {telegramUserId(question)}</span>
      <span className="block text-[10px] text-slate-500">Phone: {phoneNumber(question.user)}</span>
    </div>
  );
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
  const languagesResource = useApiResource('/languages');
  const languages = Array.isArray(languagesResource.data) ? languagesResource.data : [];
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
          <span className="mt-1 block text-[10px] text-slate-400">
            {(languages.find(l => l.code === question.langCode)?.name ?? 'Unknown language')} · {questionAge(question.createdAt)}
          </span>
        </>
      ),
    };
    const userColumn = {
      key: 'user',
      label: 'User',
      render: question => <UserDetails question={question} />,
    };
    const topicColumn = {
      key: 'topic',
      label: 'Topic context',
      render: question => <span className="text-xs text-slate-600">{topicContext(question)}</span>,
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

    if (status === 'ANSWERED') {
      return [
        questionColumn,
        userColumn,
        topicColumn,
        {
          key: 'createdAt',
          label: 'Submitted',
          render: question => (
            <span title={receivedAt(question.createdAt)}>{receivedAt(question.createdAt)}</span>
          ),
        },
        {
          key: 'response',
          label: 'Admin response',
          render: question => {
            const response = latestResponse(question);
            return response ? (
              <span
                className="block max-w-xl overflow-hidden text-ellipsis whitespace-nowrap text-xs text-slate-700"
                title={response.body}
              >
                {response.body}
              </span>
            ) : (
              <span className="text-xs text-slate-500">Not provided</span>
            );
          },
        },
        {
          key: 'responseDate',
          label: 'Response date',
          render: question => {
            const response = latestResponse(question);
            return response ? receivedAt(response.createdAt) : 'Not provided';
          },
        },
        actionColumn,
      ];
    }

    return [
      questionColumn,
      userColumn,
      topicColumn,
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
  }, [languages, status]);

  return (
    <div className="space-y-5">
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
                  {(languages.find(l => l.code === selected.langCode)?.name ?? 'Unknown language')} · {questionAge(selected.createdAt)}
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
                <p className="m-0 mt-0.5 text-slate-700">{telegramHandle(selected.user)}</p>
              </div>
              <div>
                <p className="m-0 text-[9px] font-bold uppercase tracking-wider text-slate-400">Phone number</p>
                <p className="m-0 mt-0.5 text-slate-700">{phoneNumber(selected.user)}</p>
              </div>
              <div>
                <p className="m-0 text-[9px] font-bold uppercase tracking-wider text-slate-400">Telegram user ID</p>
                <p className="m-0 mt-0.5 text-slate-700">{telegramUserId(selected)}</p>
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
