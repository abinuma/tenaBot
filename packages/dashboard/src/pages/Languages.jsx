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
    if (!window.confirm(`Delete ${language.name} (${language.code})? In-use languages must be deactivated.`)) return;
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
    { key: 'code', label: 'Language code', render: language => <span className="font-mono text-xs font-bold text-black">{language.code}</span> },
    { key: 'name', label: 'Display name', render: language => <span className="text-black">{language.name}</span> },
    { key: 'status', label: 'Status', render: language => <StatusBadge status={language.isActive ? 'ACTIVE' : 'INACTIVE'} /> },
    ...(canManage ? [{
      key: 'actions', label: 'Actions', render: language => (
        <div className="flex flex-wrap gap-2">
          <button className="rounded px-1.5 py-1 font-semibold text-brand-700 transition-colors hover:bg-brand-50 hover:text-brand-700 disabled:opacity-50" type="button" disabled={busy} onClick={() => editLanguage(language)}>Edit</button>
          <button className="rounded px-1.5 py-1 font-semibold text-brand-700 transition-colors hover:bg-brand-50 hover:text-brand-700 disabled:opacity-50" type="button" disabled={busy} onClick={() => toggleActive(language)}>{language.isActive ? 'Deactivate' : 'Activate'}</button>
          <button className="rounded px-1.5 py-1 font-semibold text-rose-700 transition-colors hover:bg-rose-50 hover:text-rose-800 disabled:opacity-50" type="button" disabled={busy} onClick={() => deleteLanguage(language)}>Delete</button>
        </div>
      ),
    }] : []),
  ];

  return (
    <div className="space-y-5">
      <header>
        <h1 className="m-0 font-serif text-3xl font-medium text-ink">Languages</h1>
      </header>
      <section className="grid gap-3 sm:grid-cols-2">
        <article className="rounded-xl border border-slate-200 bg-white p-4"><p className="m-0 text-[10px] font-semibold text-slate-500">Configured languages</p><strong className="mt-2 block font-serif text-3xl font-semibold text-slate-700">{resource.loading ? '…' : languages.length}</strong></article>
        <article className="rounded-xl border border-slate-200 bg-white p-4"><p className="m-0 text-[10px] font-semibold text-slate-500">Currently active</p><strong className="mt-2 block font-serif text-3xl font-semibold text-brand-700">{resource.loading ? '…' : activeCount}</strong></article>
      </section>
      {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800" role="alert">{error}</p>}
      {canManage && !formOpen && <div>
        <button className="inline-flex min-h-10 items-center rounded-lg bg-brand-700 px-4 text-xs font-bold text-white hover:bg-brand-600" type="button" onClick={startNewLanguage}>＋ New language</button>
      </div>}
      {canManage && formOpen && <form className="grid min-w-0 grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 xl:grid-cols-4" onSubmit={saveLanguage}>
        <FormField id="language-code" label="Language code">
          <input className="min-h-10 w-full min-w-0 rounded-lg border border-slate-200 px-3 text-xs" id="language-code" required maxLength={3} pattern="[A-Za-z]{2,3}" value={form.code} onChange={event => setForm({ ...form, code: event.target.value.toLowerCase() })} />
        </FormField>
        <FormField id="language-name" label="Display name"><input className="min-h-10 w-full min-w-0 rounded-lg border border-slate-200 px-3 text-xs" id="language-name" required maxLength={100} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} /></FormField>
        <label className="flex min-h-10 items-center gap-2 self-end text-xs font-medium text-slate-700"><input type="checkbox" checked={form.isActive} onChange={event => setForm({ ...form, isActive: event.target.checked })} />Active in bot</label>
        <div className="flex flex-wrap items-center gap-2 sm:col-span-2 xl:col-span-1"><button type="button" className="rounded-lg border border-slate-200 px-3 py-2 text-xs" onClick={resetForm}>Cancel</button><button className="rounded-lg bg-brand-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50" disabled={busy}>{editing ? 'Save changes' : 'Add language'}</button></div>
      </form>}
      <section className="rounded-xl border border-slate-200 bg-white p-3 sm:p-5">
        <div className="mb-4">
          <h2 className="m-0 font-serif text-lg font-medium text-slate-700">Language</h2>
        </div>
        <DataTable columns={columns} rows={languages} loading={resource.loading} error={resource.error} onRetry={() => resource.reload().catch(() => {})} emptyTitle="No languages configured" emptyDescription="Add a language to make it available in the bot." />
      </section>
      <aside className="rounded-xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-600"><strong className="block text-[11px] text-slate-700">Existing data is protected</strong><p className="mb-0 mt-1">Languages referenced by users or translated content cannot be deleted. Deactivate them to remove them from new choices while preserving saved data. At least one language must stay active.</p></aside>
    </div>
  );
}
