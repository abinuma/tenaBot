import { useState } from 'react';
import DataTable from '../components/common/DataTable.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { FormField } from '../components/forms/FormField.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useApiResource } from '../hooks/useApiResource.js';
import { apiRequest } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';

const TYPES = [
  { code: 'age-groups', label: 'Age groups' },
  { code: 'religions', label: 'Religions' },
];
const EMPTY_FORM = { code: '', sortOrder: 0, isActive: true, translations: {} };

export default function ProfileOptions() {
  const [type, setType] = useState(TYPES[0].code);
  const optionsResource = useApiResource(`/profile-options/${type}/admin`, { initialValue: [] });
  const languagesResource = useApiResource('/languages/admin', { initialValue: [] });
  const { roles } = useAuth();
  const { showSuccess } = useToast();
  const canManage = roles.includes('SUPER_ADMIN') || roles.includes('CONTENT_MANAGER');
  const options = Array.isArray(optionsResource.data) ? optionsResource.data : [];
  const languages = (Array.isArray(languagesResource.data) ? languagesResource.data : []).filter(
    item => item.isActive
  );
  const [form, setForm] = useState(EMPTY_FORM);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function resetForm() {
    setForm(EMPTY_FORM);
    setEditing(null);
    setError('');
  }

  function selectType(nextType) {
    setType(nextType);
    resetForm();
  }

  function editOption(option) {
    setEditing(option);
    setForm({
      code: option.code,
      sortOrder: option.sortOrder,
      isActive: option.isActive,
      translations: Object.fromEntries(
        option.translations.map(({ langCode, label }) => [langCode, label])
      ),
    });
    setError('');
  }

  async function saveOption(event) {
    event.preventDefault();
    const wasEditing = Boolean(editing);
    setBusy(true);
    setError('');
    const translations = Object.entries(form.translations)
      .map(([langCode, label]) => ({ langCode, label: label.trim() }))
      .filter(item => item.label);
    if (!translations.length) {
      setError('Add a label in at least one active language.');
      setBusy(false);
      return;
    }
    try {
      await apiRequest(
        editing ? `/profile-options/${type}/${editing.id}` : `/profile-options/${type}`,
        {
          method: editing ? 'PUT' : 'POST',
          body: {
            code: form.code,
            sortOrder: Number(form.sortOrder),
            isActive: form.isActive,
            ...(editing ? {} : { translations }),
            ...(editing && translations.length ? { translations } : {}),
          },
        }
      );
      resetForm();
      await optionsResource.reload();
      showSuccess(wasEditing ? 'Profile option updated' : 'Profile option created');
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(option) {
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/profile-options/${type}/${option.id}`, {
        method: 'PUT',
        body: { isActive: !option.isActive },
      });
      await optionsResource.reload();
      showSuccess(option.isActive ? 'Profile option deactivated' : 'Profile option activated');
    } catch (changeError) {
      setError(changeError.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteOption(option) {
    if (
      !window.confirm(
        `Delete “${option.code}”? Options saved in profiles must be deactivated instead.`
      )
    )
      return;
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/profile-options/${type}/${option.id}`, { method: 'DELETE' });
      await optionsResource.reload();
      showSuccess('Profile option deleted');
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setBusy(false);
    }
  }

  const columns = [
    {
      key: 'code',
      label: 'Code',
      render: option => (
        <span className="font-mono font-semibold text-slate-700">{option.code}</span>
      ),
    },
    {
      key: 'translations',
      label: 'Labels',
      render: option => (
        <div className="grid gap-1">
          {option.translations.map(translation => (
            <span key={translation.langCode}>
              <b className="mr-1 font-semibold text-slate-500">
                {(languages.find(l => l.code === translation.langCode)?.name ?? translation.langCode)}:
              </b>
              {translation.label}
            </span>
          ))}
        </div>
      ),
    },
    { key: 'sortOrder', label: 'Order' },
    {
      key: 'isActive',
      label: 'Availability',
      render: option => <StatusBadge status={option.isActive ? 'ACTIVE' : 'INACTIVE'} />,
    },
    ...(canManage
      ? [
          {
            key: 'actions',
            label: 'Actions',
            render: option => (
              <div className="flex flex-wrap gap-2">
                <button
                  className="font-semibold text-brand-700"
                  type="button"
                  disabled={busy}
                  onClick={() => editOption(option)}
                >
                  Edit
                </button>
                <button
                  className="font-semibold text-brand-700"
                  type="button"
                  disabled={busy}
                  onClick={() => toggleActive(option)}
                >
                  {option.isActive ? 'Deactivate' : 'Activate'}
                </button>
                <button
                  className="font-semibold text-rose-700"
                  type="button"
                  disabled={busy}
                  onClick={() => deleteOption(option)}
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
      <header>
        <p className="mb-1 text-[9px] font-extrabold tracking-[1.6px] text-brand-600">
          USER PROFILES
        </p>
        <h1 className="m-0 font-serif text-3xl font-medium text-ink">Profile options</h1>
        <p className="mb-0 mt-2 text-xs text-slate-500">
          Manage the active age groups and religions offered during bot onboarding.
        </p>
      </header>
      <nav className="flex gap-2" aria-label="Profile option type">
        {TYPES.map(item => (
          <button
            key={item.code}
            type="button"
            onClick={() => selectType(item.code)}
            className={`rounded-lg px-4 py-2 text-xs font-bold ${type === item.code ? 'bg-brand-700 text-white' : 'border border-slate-200 bg-white text-slate-600'}`}
          >
            {item.label}
          </button>
        ))}
      </nav>
      {error && (
        <p
          className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
          role="alert"
        >
          {error}
        </p>
      )}
      {canManage && (
        <form
          className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3"
          onSubmit={saveOption}
        >
          <FormField
            id="option-code"
            label="Stable code"
            hint="Lowercase letters, digits, and underscores; existing profile values are preserved."
          >
            <input
              className="min-h-10 w-full rounded-lg border border-slate-200 px-3 text-xs"
              id="option-code"
              required
              maxLength={40}
              pattern="[a-z0-9]+(_[a-z0-9]+)*"
              value={form.code}
              onChange={event => setForm({ ...form, code: event.target.value })}
            />
          </FormField>
          <FormField id="option-order" label="Display order">
            <input
              className="min-h-10 w-full rounded-lg border border-slate-200 px-3 text-xs"
              id="option-order"
              type="number"
              min="0"
              step="1"
              value={form.sortOrder}
              onChange={event => setForm({ ...form, sortOrder: event.target.value })}
            />
          </FormField>
          <label className="flex items-center gap-2 self-center text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={event => setForm({ ...form, isActive: event.target.checked })}
            />
            Active in bot
          </label>
          <div className="grid gap-3 sm:col-span-3 sm:grid-cols-2">
            {languages.map(language => (
              <FormField
                key={language.code}
                id={`label-${language.code}`}
                label={`${language.name} label`}
              >
                <input
                  className="min-h-10 w-full rounded-lg border border-slate-200 px-3 text-xs"
                  id={`label-${language.code}`}
                  maxLength={150}
                  value={form.translations[language.code] ?? ''}
                  onChange={event =>
                    setForm({
                      ...form,
                      translations: { ...form.translations, [language.code]: event.target.value },
                    })
                  }
                />
              </FormField>
            ))}
          </div>
          <div className="flex gap-2 sm:col-span-3">
            {editing && (
              <button
                type="button"
                className="rounded-lg border px-3 py-2 text-xs"
                onClick={resetForm}
              >
                Cancel
              </button>
            )}
            <button
              className="rounded-lg bg-brand-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              disabled={busy || languages.length === 0}
            >
              {editing ? 'Save changes' : `Add ${type === 'age-groups' ? 'age group' : 'religion'}`}
            </button>
          </div>
        </form>
      )}
      <section className="rounded-xl border border-slate-200 bg-white p-3 sm:p-5">
        <div className="mb-4">
          <h2 className="m-0 font-serif text-lg font-medium text-slate-700">
            {TYPES.find(item => item.code === type)?.label}
          </h2>
          <p className="mb-0 mt-1 text-[10px] text-slate-400">
            The bot offers active options only. Existing profile values remain unchanged when an
            option is deactivated.
          </p>
        </div>
        <DataTable
          columns={columns}
          rows={options}
          loading={optionsResource.loading}
          error={optionsResource.error}
          onRetry={() => optionsResource.reload().catch(() => {})}
          emptyTitle="No profile options"
          emptyDescription="Add an option to make it available in onboarding."
        />
      </section>
      <aside className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-xs leading-relaxed text-blue-950">
        <strong className="block text-[11px]">Existing profile data is protected</strong>
        <p className="mb-0 mt-1">
          Options already used in profiles cannot be deleted or have their code changed. Deactivate
          them to remove them from new choices while keeping saved values intact.
        </p>
      </aside>
    </div>
  );
}
