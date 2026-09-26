import { useMemo, useState } from 'react';
import DataTable from '../components/common/DataTable.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { useApiResource } from '../hooks/useApiResource.js';

const LANGUAGE_DETAILS = Object.freeze({
  en: { label: 'English', standard: 'ISO 639-1' },
  am: { label: 'Amharic', standard: 'ISO 639-1' },
  om: { label: 'Afaan Oromo', standard: 'ISO 639-1' },
  ti: { label: 'Tigrinya', standard: 'ISO 639-1' },
  sid: { label: 'Sidama', standard: 'ISO 639-3' },
  ktb: { label: 'Kambaata', standard: 'ISO 639-3' },
  wal: { label: 'Wolaita', standard: 'ISO 639-3' },
});

export default function Languages() {
  const resource = useApiResource('/languages/admin', { initialValue: [] });
  const [query, setQuery] = useState('');
  const languages = Array.isArray(resource.data) ? resource.data : [];
  const filtered = useMemo(
    () =>
      languages.filter(language => {
        const details = LANGUAGE_DETAILS[language.code] ?? {};
        return `${language.code} ${language.name} ${details.label ?? ''}`
          .toLowerCase()
          .includes(query.trim().toLowerCase());
      }),
    [languages, query]
  );
  const activeCount = languages.filter(language => language.isActive).length;
  const columns = [
    {
      key: 'code',
      label: 'Language code',
      render: language => (
        <span className="font-mono text-xs font-bold tracking-wide text-slate-700">
          {language.code.toUpperCase()}
        </span>
      ),
    },
    {
      key: 'name',
      label: 'Name',
      render: language => (
        <div>
          <strong className="block text-xs font-semibold text-slate-700">
            {LANGUAGE_DETAILS[language.code]?.label ?? language.name}
          </strong>
          {language.name !== LANGUAGE_DETAILS[language.code]?.label && (
            <span className="text-[10px] text-slate-400">{language.name}</span>
          )}
        </div>
      ),
    },
    {
      key: 'standard',
      label: 'Code standard',
      render: language => (
        <span className="text-[10px] text-slate-500">
          {LANGUAGE_DETAILS[language.code]?.standard ?? 'ISO 639'}
        </span>
      ),
    },
    {
      key: 'isActive',
      label: 'Availability',
      render: language => <StatusBadge status={language.isActive ? 'ACTIVE' : 'INACTIVE'} />,
    },
  ];

  return (
    <div className="space-y-5">
      <header>
        <p className="mb-1 text-[9px] font-extrabold tracking-[1.6px] text-brand-600">
          LOCALIZATION
        </p>
        <h1 className="m-0 font-serif text-3xl font-medium text-ink">Languages</h1>
        <p className="mb-0 mt-2 text-xs text-slate-500">
          Review the language codes and availability configured for TenaLink.
        </p>
      </header>
      <section className="grid gap-3 sm:grid-cols-2">
        <article className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="m-0 text-[10px] font-semibold text-slate-500">Configured languages</p>
          <strong className="mt-2 block font-serif text-3xl font-semibold text-slate-700">
            {resource.loading ? '…' : languages.length}
          </strong>
        </article>
        <article className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="m-0 text-[10px] font-semibold text-slate-500">Currently active</p>
          <strong className="mt-2 block font-serif text-3xl font-semibold text-brand-700">
            {resource.loading ? '…' : activeCount}
          </strong>
        </article>
      </section>
      {resource.error && (
        <div
          className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
          role="alert"
        >
          <span>{resource.error.message}</span>
          <button
            className="font-bold text-brand-700"
            type="button"
            onClick={() => resource.reload().catch(() => {})}
          >
            Retry
          </button>
        </div>
      )}
      <section className="rounded-xl border border-slate-200 bg-white p-3 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="m-0 font-serif text-lg font-medium text-slate-700">
              Language directory
            </h2>
            <p className="mb-0 mt-1 text-[10px] text-slate-400">
              Only active languages are offered in bot interactions.
            </p>
          </div>
          <input
            className="min-h-10 min-w-48 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-50"
            aria-label="Search languages"
            placeholder="Search language or code"
            value={query}
            onChange={event => setQuery(event.target.value)}
          />
        </div>
        <DataTable
          columns={columns}
          rows={filtered}
          loading={resource.loading}
          error={resource.error}
          onRetry={() => resource.reload().catch(() => {})}
          emptyTitle="No matching languages"
          emptyDescription={
            query ? 'Try another language name or code.' : 'No languages are configured.'
          }
        />
      </section>
      <aside className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-xs leading-relaxed text-blue-950">
        <strong className="block text-[11px]">Language configuration</strong>
        <p className="mb-0 mt-1">
          This view reflects languages configured by the platform. Adding languages and changing
          their active state are not exposed as staff actions in the current API.
        </p>
      </aside>
    </div>
  );
}
