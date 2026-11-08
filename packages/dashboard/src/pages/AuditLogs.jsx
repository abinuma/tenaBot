import { useMemo, useState } from 'react';
import DataTable from '../components/common/DataTable.jsx';
import Pagination from '../components/common/Pagination.jsx';
import { FormField } from '../components/forms/FormField.jsx';
import { usePaginatedResource } from '../hooks/useApiResource.js';
import { formatErrorMessage } from '../utils/formatError.js';

const EMPTY_FILTERS = {
  actorId: '',
  action: '',
  resourceType: '',
  resourceId: '',
  from: '',
  to: '',
};

function formatTimestamp(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export default function AuditLogs() {
  const [draft, setDraft] = useState(EMPTY_FILTERS);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const params = useMemo(() => {
    const query = new URLSearchParams();
    for (const key of ['actorId', 'action', 'resourceType', 'resourceId']) {
      if (filters[key].trim()) query.set(key, filters[key].trim());
    }
    if (filters.from) query.set('from', new Date(filters.from).toISOString());
    if (filters.to) query.set('to', new Date(filters.to).toISOString());
    return query.toString();
  }, [filters]);
  const path = `/audit-logs${params ? `?${params}` : ''}`;
  const resource = usePaginatedResource(path, { initialPage: 1, limit: 20 });
  const entries = resource.data?.items ?? [];
  const pagination = resource.data?.pagination ?? {};

  function applyFilters(event) {
    event.preventDefault();
    setFilters(draft);
    resource.setPage(1);
  }

  function clearFilters() {
    setDraft(EMPTY_FILTERS);
    setFilters(EMPTY_FILTERS);
    resource.setPage(1);
  }

  const columns = [
    {
      key: 'timestamp',
      label: 'When',
      render: entry => (
        <time dateTime={entry.timestamp} className="whitespace-nowrap text-[10px] text-slate-500">
          {formatTimestamp(entry.timestamp)}
        </time>
      ),
    },
    {
      key: 'action',
      label: 'Action',
      render: entry => (
        <span className="rounded-md bg-brand-50 px-2 py-1 text-[9px] font-bold tracking-wide text-brand-700">
          {entry.action}
        </span>
      ),
    },
    {
      key: 'resource',
      label: 'Resource',
      render: entry => (
        <div>
          <strong className="block text-[11px] font-semibold text-slate-700">
            {entry.resourceType}
          </strong>
          <span className="font-mono text-[9px] text-slate-400">{entry.resourceId}</span>
        </div>
      ),
    },
    {
      key: 'actorId',
      label: 'Actor',
      render: entry => (
        <span className="font-mono text-[9px] text-slate-500">{entry.actorId ?? 'System'}</span>
      ),
    },
    {
      key: 'metadata',
      label: 'Details',
      render: entry =>
        entry.metadata && Object.keys(entry.metadata).length > 0 ? (
          <details className="max-w-xs">
            <summary className="cursor-pointer text-[10px] font-semibold text-brand-700">
              View details
            </summary>
            <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-md bg-slate-50 p-2 text-[9px] leading-relaxed text-slate-600">
              {JSON.stringify(entry.metadata, null, 2)}
            </pre>
          </details>
        ) : (
          <span className="text-[10px] text-slate-400">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <header>
        <p className="mb-1 text-[9px] font-extrabold tracking-[1.6px] text-brand-600">GOVERNANCE</p>
        <h1 className="m-0 font-serif text-3xl font-medium text-ink">Audit logs</h1>
        <p className="mb-0 mt-2 text-xs text-slate-500">
          Read-only history of important staff and content actions, newest first.
        </p>
      </header>
      {resource.error && entries.length > 0 && (
        <div
          className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
          role="alert"
        >
          <span>{formatErrorMessage(resource.error)}</span>
          <button
            className="font-bold text-brand-700"
            type="button"
            onClick={() => resource.reload().catch(() => {})}
          >
            Retry
          </button>
        </div>
      )}
      <form
        className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3"
        onSubmit={applyFilters}
      >
        <FormField
          id="audit-actor"
          label="Actor ID"
          value={draft.actorId}
          onChange={event => setDraft({ ...draft, actorId: event.target.value })}
          placeholder="Staff UUID"
        />
        <FormField
          id="audit-action"
          label="Action"
          value={draft.action}
          onChange={event => setDraft({ ...draft, action: event.target.value })}
          placeholder="e.g. CONTENT_CREATED"
          maxLength={100}
        />
        <FormField
          id="audit-resource-type"
          label="Resource type"
          value={draft.resourceType}
          onChange={event => setDraft({ ...draft, resourceType: event.target.value })}
          placeholder="e.g. Content"
          maxLength={100}
        />
        <FormField
          id="audit-resource-id"
          label="Resource ID"
          value={draft.resourceId}
          onChange={event => setDraft({ ...draft, resourceId: event.target.value })}
          placeholder="Resource identifier"
          maxLength={100}
        />
        <FormField
          id="audit-from"
          label="From"
          type="datetime-local"
          value={draft.from}
          onChange={event => setDraft({ ...draft, from: event.target.value })}
        />
        <FormField
          id="audit-to"
          label="To"
          type="datetime-local"
          value={draft.to}
          onChange={event => setDraft({ ...draft, to: event.target.value })}
        />
        <div className="flex items-center justify-end gap-2 sm:col-span-2 lg:col-span-3">
          <button
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            type="button"
            onClick={clearFilters}
          >
            Clear filters
          </button>
          <button
            className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700"
            type="submit"
          >
            Apply filters
          </button>
        </div>
      </form>
      <section className="rounded-xl border border-slate-200 bg-white p-3 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <p className="m-0 text-xs text-slate-500">
            {pagination.total ?? 0} audit entr{pagination.total === 1 ? 'y' : 'ies'}
          </p>
          <span className="text-[10px] text-slate-400">Append-only history</span>
        </div>
        <DataTable
          columns={columns}
          rows={entries}
          loading={resource.loading}
          error={resource.error}
          onRetry={() => resource.reload().catch(() => {})}
          emptyTitle="No audit records found"
          emptyDescription="Try adjusting the filters or date range."
        />
        <Pagination
          page={pagination.page ?? resource.page}
          limit={pagination.limit ?? 20}
          total={pagination.total ?? 0}
          totalPages={pagination.totalPages ?? 0}
          onPageChange={resource.setPage}
          label="audit entries"
        />
      </section>
    </div>
  );
}
