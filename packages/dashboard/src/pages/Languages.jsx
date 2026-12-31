import { useState } from 'react';
import DataTable from '../components/common/DataTable.jsx';
import { FormField } from '../components/forms/FormField.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useApiResource } from '../hooks/useApiResource.js';
import { apiRequest } from '../api/client.js';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { useToast } from '../context/ToastContext.jsx';

const EMPTY_FORM = { code: '', name: '', isActive: true };

export default function Languages() {
  const resource = useApiResource('/languages/admin', { initialValue: [] });
  const { roles } = useAuth();
  const { showSuccess } = useToast();
  const canManage = roles.includes('SUPER_ADMIN') || roles.includes('CONTENT_MANAGER');

  const [form, setForm] = useState(EMPTY_FORM);
  const [editing, setEditing] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const languages = Array.isArray(resource.data) ? resource.data : [];
  const activeCount = languages.filter(language => language.isActive).length;

  function resetForm() {
    setForm(EMPTY_FORM);
    setEditing(null);
    setFormOpen(false);
    setError('');
  }

  function startNewLanguage() {
    setForm(EMPTY_FORM);
    setEditing(null);
    setFormOpen(true);
    setError('');
  }

  async function saveLanguage(event) {
    event.preventDefault();
    const wasEditing = Boolean(editing);
    setBusy(true);
    setError('');
    try {
      await apiRequest(editing ? `/languages/${editing.code}` : '/languages', {
        method: editing ? 'PUT' : 'POST',
        body: form,
      });
      resetForm();
      await resource.reload();
      showSuccess(wasEditing ? 'Language updated' : 'Language created');
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  }

  function editLanguage(language) {
    setEditing(language);
    setForm({ code: language.code, name: language.name, isActive: language.isActive });
    setFormOpen(true);
    setError('');
  }

  async function toggleActive(language) {
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/languages/${language.code}`, {
        method: 'PUT',
        body: { isActive: !language.isActive },
      });
      await resource.reload();
      showSuccess(language.isActive ? 'Language deactivated' : 'Language activated');
    } catch (changeError) {
      setError(changeError.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteLanguage(language) {
    if (!window.confirm(`Delete ${language.name}? In-use languages must be deactivated.`)) return;
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/languages/${language.code}`, { method: 'DELETE' });
      await resource.reload();
      showSuccess('Language deleted');
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setBusy(false);
    }
  }

  const columns = [
    {
      key: 'code',
      label: 'Language code',
      render: language => (
        <span className="font-mono text-xs font-semibold text-slate-700">
          {language.code}
        </span>
      ),
    },
    {
      key: 'name',
      label: 'Display name',
      render: language => (
        <strong className="block truncate text-xs font-semibold text-slate-700">
          {language.name}
        </strong>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: language => (
        <StatusBadge status={language.isActive ? 'ACTIVE' : 'INACTIVE'} />
      ),
    },
    ...(canManage
      ? [
          {
            key: 'actions',
            label: 'Actions',
            align: 'right',
            render: language => (
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  className="text-[10px] font-bold text-brand-700 hover:underline disabled:opacity-50"
                  type="button"
                  disabled={busy}
                  onClick={() => editLanguage(language)}
                >
                  Edit
                </button>
                <button
                  className="text-[10px] font-bold text-slate-500 hover:underline disabled:opacity-50"
                  type="button"
                  disabled={busy}
                  onClick={() => toggleActive(language)}
                >
                  {language.isActive ? 'Deactivate' : 'Activate'}
                </button>
                <button
                  className="text-[10px] font-bold text-rose-700 hover:underline disabled:opacity-50"
                  type="button"
                  disabled={busy}
                  onClick={() => deleteLanguage(language)}
                >
                  Delete
                </button>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      <div className="-mx-4 -my-6 flex flex-col gap-6 px-4 py-4 md:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="m-0 font-serif text-[28px] font-bold leading-[34px] tracking-[-0.25px] text-slate-800">Languages</h1>
          {canManage && (
            <button className="inline-flex shrink-0 items-center justify-center rounded-lg bg-brand-600 px-3 py-2 text-xs font-bold text-white hover:bg-brand-700" type="button" onClick={startNewLanguage}>
              Add language
            </button>
          )}
        </div>

        <section className="grid grid-cols-2 gap-3" aria-label="Language metrics">
          <article className="flex min-h-[104px] flex-col justify-between gap-2 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <span className="text-[13px] text-slate-600">Configured languages</span>
            <strong className="font-serif text-[28px] font-bold leading-none text-slate-800">{resource.loading ? '…' : languages.length}</strong>
          </article>
          <article className="flex min-h-[104px] flex-col justify-between gap-2 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <span className="text-[13px] text-slate-600">Currently active</span>
            <strong className="font-serif text-[28px] font-bold leading-none text-brand-700">{resource.loading ? '…' : activeCount}</strong>
          </article>
        </section>

        {error && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800" role="alert">
            <span>{error}</span>
            <button className="font-bold text-rose-900" type="button" onClick={() => { setError(''); resource.reload(); }}>Retry</button>
          </div>
        )}

        <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm" aria-label="Configured languages list">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-2">
            <span className="text-[12px] font-bold uppercase tracking-[0.6px] text-slate-400">Language</span>
            <span className="text-[12px] font-bold uppercase tracking-[0.6px] text-slate-400">Status</span>
          </div>
          {resource.loading && languages.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-slate-400" role="status">Loading languages…</div>
          ) : resource.error && languages.length === 0 ? (
            <div className="p-4" role="alert">
              <p className="m-0 text-xs text-rose-800">{resource.error.message}</p>
              <button className="mt-2 text-xs font-bold text-brand-700" type="button" onClick={() => resource.reload().catch(() => {})}>Try again</button>
            </div>
          ) : languages.length === 0 ? (
            <p className="m-0 px-4 py-8 text-center text-sm text-slate-600">No languages configured</p>
          ) : (
            <div className="divide-y divide-slate-200">
              {languages.map(language => (
                <div className="flex flex-col gap-2 p-4" key={language.code}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="shrink-0 rounded bg-slate-100 px-2 py-1 font-mono text-[13px] text-slate-600">{language.code}</span>
                      <span className="truncate text-[15px] font-bold text-slate-800">{language.name}</span>
                    </div>
                    <StatusBadge status={language.isActive ? 'ACTIVE' : 'INACTIVE'} />
                  </div>
                  {canManage && (
                    <div className="flex items-center justify-end gap-4">
                      <button className="text-xs font-bold text-brand-700 hover:underline disabled:opacity-50" type="button" disabled={busy} onClick={() => editLanguage(language)}>Edit</button>
                      <button className="text-xs text-slate-700 hover:underline disabled:opacity-50" type="button" disabled={busy} onClick={() => toggleActive(language)}>{language.isActive ? 'Deactivate' : 'Activate'}</button>
                      <button className="text-xs text-rose-700 hover:underline disabled:opacity-50" type="button" disabled={busy} onClick={() => deleteLanguage(language)}>Delete</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <aside className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-white p-4 shadow-sm" aria-label="Data protection notice">
          <h2 className="m-0 text-[15px] font-bold text-slate-800">Existing data is protected</h2>
          <p className="m-0 text-[13px] leading-[18px] text-slate-600">Languages referenced by users or translated content cannot be deleted. Deactivate them to remove them from new choices while preserving saved data. At least one language must stay active.</p>
        </aside>
      </div>

      <div className="hidden md:block">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="m-0 font-serif text-3xl font-medium text-ink">Languages</h1>
        </div>
        {canManage && (
          <button
            className="inline-flex min-h-10 items-center rounded-lg bg-brand-600 px-4 text-xs font-bold text-white hover:bg-brand-700"
            type="button"
            onClick={startNewLanguage}
          >
            Add language
          </button>
        )}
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

      {(error || (resource.error && languages.length > 0)) && (
        <div
          className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
          role="alert"
        >
          <span>{error || resource.error?.message}</span>
          <button
            className="text-[10px] font-bold uppercase tracking-wider text-rose-900 hover:underline"
            type="button"
            onClick={() => {
              setError('');
              resource.reload();
            }}
          >
            Retry
          </button>
        </div>
      )}

      <DataTable
        columns={columns}
        rows={languages}
        loading={resource.loading}
        error={languages.length === 0 ? resource.error : null}
        onRetry={() => resource.reload().catch(() => {})}
        rowHover={false}
        emptyTitle="No languages configured"
        emptyDescription="Add a language to make it available in the bot."
        getRowKey={row => row.code}
      />

      <aside className="rounded-xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-600">
        <strong className="block text-[11px] text-slate-700">Existing data is protected</strong>
        <p className="mb-0 mt-1">
          Languages referenced by users or translated content cannot be deleted. Deactivate them to remove them from new choices while preserving saved data. At least one language must stay active.
        </p>
      </aside>
      </div>

      {/* Language Form Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !busy) resetForm();
          }}
        >
          <section
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="language-form-title"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 id="language-form-title" className="m-0 font-serif text-xl font-medium text-ink">
                {editing ? 'Edit language' : 'Add new language'}
              </h2>
              <button
                type="button"
                className="text-slate-400 hover:text-slate-600 text-lg font-bold"
                onClick={resetForm}
              >
                ✕
              </button>
            </div>

            <form className="mt-4 grid gap-4" onSubmit={saveLanguage}>
              <FormField
                id="language-code"
                label="Language code"
                hint="2 or 3 letter ISO code (e.g. en, am, om, ti)"
              >
                <input
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs font-mono text-slate-700 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-50 disabled:bg-slate-50"
                  id="language-code"
                  required
                  disabled={Boolean(editing)}
                  maxLength={3}
                  pattern="[A-Za-z]{2,3}"
                  placeholder="am"
                  value={form.code}
                  onChange={event => setForm({ ...form, code: event.target.value.toLowerCase() })}
                />
              </FormField>

              <FormField
                id="language-name"
                label="Display name"
                hint="Name shown to users (e.g. Amharic / አማርኛ)"
              >
                <input
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-700 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-50"
                  id="language-name"
                  required
                  maxLength={100}
                  placeholder="Amharic"
                  value={form.name}
                  onChange={event => setForm({ ...form, name: event.target.value })}
                />
              </FormField>

              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  checked={form.isActive}
                  onChange={event => setForm({ ...form, isActive: event.target.checked })}
                />
                Active in bot and translation workspace
              </label>

              {error && (
                <p className="m-0 text-xs text-rose-700" role="alert">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  onClick={resetForm}
                  disabled={busy}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50"
                  disabled={busy || !form.code.trim() || !form.name.trim()}
                >
                  {busy ? 'Saving…' : editing ? 'Save changes' : 'Add language'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
