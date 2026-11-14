import { useState } from 'react';
import DataTable from '../components/common/DataTable.jsx';
import Pagination from '../components/common/Pagination.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { FormField } from '../components/forms/FormField.jsx';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useApiResource, usePaginatedResource } from '../hooks/useApiResource.js';
import { ALL_ROLE_LABELS, ROLE_LABELS } from '../utils/roles.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatErrorMessage } from '../utils/formatError.js';

const ROLES = Object.keys(ROLE_LABELS);
const EMPTY_FORM = {
  email: '',
  name: '',
  password: '',
  roles: ['TRANSLATOR'],
  translatorLanguages: [],
};

export default function Staff() {
  const { staff: currentStaff } = useAuth();
  const { showSuccess } = useToast();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [passwordTarget, setPasswordTarget] = useState(null);
  const [password, setPassword] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const resource = usePaginatedResource('/staff', { initialPage: 1, limit: 20 });
  const languagesResource = useApiResource('/languages/admin', { initialValue: [] });
  const languages = Array.isArray(languagesResource.data) ? languagesResource.data : [];
  const staffItems = resource.data?.items ?? [];
  const pagination = resource.data?.pagination ?? {};

  function closeForm() {
    setFormOpen(false);
    setEditing(null);
    setForm(EMPTY_FORM);
    setError('');
  }
  function beginCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setError('');
    setFormOpen(true);
  }
  function beginEdit(member) {
    setEditing(member);
    setForm({
      email: member.email,
      name: member.name ?? '',
      password: '',
      roles: member.roles ?? [],
      translatorLanguages: member.translatorLanguages ?? [],
    });
    setError('');
    setFormOpen(true);
  }
  function toggleRole(role) {
    setForm(current => ({
      ...current,
      roles: current.roles.includes(role)
        ? current.roles.filter(item => item !== role)
        : [...current.roles, role],
    }));
  }

  function toggleTranslatorLanguage(code) {
    setForm(current => ({
      ...current,
      translatorLanguages: current.translatorLanguages.includes(code)
        ? current.translatorLanguages.filter(language => language !== code)
        : [...current.translatorLanguages, code],
    }));
  }

  async function saveStaff(event) {
    event.preventDefault();
    const wasEditing = Boolean(editing);
    setBusy(true);
    setError('');
    try {
      if (editing) {
        await apiRequest(`/staff/${editing.id}`, {
          method: 'PUT',
          body: {
            email: form.email,
            name: form.name.trim() || null,
            roles: form.roles,
            translatorLanguages: form.roles.includes('TRANSLATOR') ? form.translatorLanguages : [],
          },
        });
      } else {
        const name = form.name.trim();
        await apiRequest('/staff', {
          method: 'POST',
          body: {
            email: form.email,
            ...(name ? { name } : {}),
            roles: form.roles,
            translatorLanguages: form.roles.includes('TRANSLATOR') ? form.translatorLanguages : [],
            password: form.password,
          },
        });
      }
      closeForm();
      await resource.reload();
      showSuccess(wasEditing ? 'Staff account updated' : 'Staff account created');
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(member) {
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/staff/${member.id}/active`, {
        method: 'PATCH',
        body: { isActive: !member.isActive },
      });
      await resource.reload();
      showSuccess(member.isActive ? 'Staff account deactivated' : 'Staff account activated');
    } catch (changeError) {
      setError(changeError.message);
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/staff/${passwordTarget.id}/password`, {
        method: 'PUT',
        body: { password },
      });
      setPasswordTarget(null);
      setPassword('');
      showSuccess('Password updated');
    } catch (resetError) {
      setError(resetError.message);
    } finally {
      setBusy(false);
    }
  }

  const columns = [
    {
      key: 'staff',
      label: 'Staff member',
      render: member => (
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">
            {(member.name || member.email).slice(0, 1).toUpperCase()}
          </span>
          <span className="min-w-0">
            <strong className="block truncate text-xs font-semibold text-slate-700">
              {member.name || 'Name not set'}
            </strong>
            <span className="block max-w-56 truncate text-[10px] text-slate-400">
              {member.email}
            </span>
          </span>
        </div>
      ),
    },
    {
      key: 'roles',
      label: 'Roles',
      render: member => (
        <div className="flex max-w-sm flex-wrap gap-1">
          {member.roles.map(role => (
            <span
              className="rounded-md bg-slate-100 px-2 py-1 text-[9px] font-medium text-slate-600"
              key={role}
            >
              {ALL_ROLE_LABELS[role] ?? ROLE_LABELS[role] ?? role}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'isActive',
      label: 'Account',
      render: member => <StatusBadge status={member.isActive ? 'ACTIVE' : 'INACTIVE'} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: member => (
        <div className="flex flex-wrap justify-end gap-2">
          <button
            className="text-[10px] font-bold text-brand-700 hover:underline"
            type="button"
            onClick={() => beginEdit(member)}
          >
            Edit
          </button>
          <button
            className="text-[10px] font-bold text-brand-700 hover:underline"
            type="button"
            onClick={() => {
              setPasswordTarget(member);
              setPassword('');
              setError('');
            }}
          >
            Reset password
          </button>
          <button
            className="text-[10px] font-bold text-slate-500 hover:underline disabled:opacity-40"
            type="button"
            disabled={busy || (member.id === currentStaff?.id && member.isActive)}
            onClick={() => toggleActive(member)}
          >
            {member.isActive ? 'Deactivate' : 'Activate'}
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="m-0 font-serif text-3xl font-medium text-ink">Staff management</h1>
        </div>
        <button
          className="inline-flex min-h-10 items-center rounded-lg bg-brand-600 px-4 text-xs font-bold text-white hover:bg-brand-700"
          type="button"
          onClick={beginCreate}
        >
          Add staff member
        </button>
      </header>
      {(error || (resource.error && staffItems.length > 0)) && (
        <div
          className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
          role="alert"
        >
          <span>{formatErrorMessage(error || resource.error)}</span>
          <button
            className="font-bold text-brand-700"
            type="button"
            onClick={() => {
              setError('');
              resource.reload().catch(() => {});
            }}
          >
            Retry
          </button>
        </div>
      )}
      <section className="rounded-xl border border-slate-200 bg-white p-3 sm:p-5">
        <p className="mb-3 mt-0 text-xs text-slate-500">
          {pagination.total ?? 0} staff account{pagination.total === 1 ? '' : 's'}
        </p>
        <DataTable
          columns={columns}
          rows={staffItems}
          loading={resource.loading}
          error={resource.error}
          onRetry={() => resource.reload().catch(() => {})}
          emptyTitle="No staff accounts"
          emptyDescription="Create an account for the first member of your team."
        />
        <Pagination
          page={pagination.page ?? resource.page}
          limit={pagination.limit ?? 20}
          total={pagination.total ?? 0}
          totalPages={pagination.totalPages ?? 0}
          onPageChange={resource.setPage}
          label="staff accounts"
        />
      </section>

      {formOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/40 p-4"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !busy) closeForm();
          }}
        >
          <section
            className="my-6 w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="staff-form-title"
          >
            <h2
              id="staff-form-title"
              className="mb-5 mt-0 font-serif text-2xl font-medium text-slate-700"
            >
              {editing ? 'Edit staff member' : 'Create staff account'}
            </h2>
            <form className="grid gap-4" onSubmit={saveStaff}>
              <FormField
                id="staff-name"
                label="Full name"
                value={form.name}
                onChange={event => setForm({ ...form, name: event.target.value })}
                maxLength={100}
              />
              <FormField
                id="staff-email"
                label="Work email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={form.email}
                onChange={event => setForm({ ...form, email: event.target.value })}
              />
              {!editing && (
                <FormField
                  id="staff-password"
                  label="Temporary password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={4}
                  maxLength={128}
                  value={form.password}
                  onChange={event => setForm({ ...form, password: event.target.value })}
                  hint="Use at least 4 characters. Share this temporary password securely."
                />
              )}
              <fieldset className="grid gap-2 rounded-lg border border-slate-200 p-4">
                <legend className="px-1 text-[11px] font-bold text-slate-700">
                  Assigned roles
                </legend>
                <p className="m-0 text-[10px] text-slate-500">
                  Select one or more roles. API permissions remain authoritative.
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {ROLES.map(role => (
                    <label
                      className="flex items-center gap-2 text-[11px] text-slate-600"
                      key={role}
                    >
                      <input
                        type="checkbox"
                        checked={form.roles.includes(role)}
                        onChange={() => toggleRole(role)}
                      />
                      {ROLE_LABELS[role]}
                    </label>
                  ))}
                </div>
                {form.roles.length === 0 && (
                  <p className="m-0 text-[10px] text-rose-700">
                    Assign at least one role to continue.
                  </p>
                )}
              </fieldset>
              {form.roles.includes('TRANSLATOR') && (
                <fieldset className="grid gap-2 rounded-lg border border-slate-200 p-4">
                  <legend className="px-1 text-[11px] font-bold text-slate-700">
                    Translator languages
                  </legend>
                  <p className="m-0 text-[10px] text-slate-500">
                    The translator can create, edit, and submit translations only in the selected active languages.
                  </p>
                  {languagesResource.loading ? (
                    <p className="m-0 text-[10px] text-slate-500">Loading languages…</p>
                  ) : languages.length === 0 ? (
                    <p className="m-0 text-[10px] text-rose-700">
                      No languages are available. Add and activate a language first.
                    </p>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {languages.map(language => {
                        const checked = form.translatorLanguages.includes(language.code);
                        return (
                          <label
                            className={`flex items-center gap-2 text-[11px] ${language.isActive || checked ? 'text-slate-600' : 'text-slate-400'}`}
                            key={language.code}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={!language.isActive && !checked}
                              onChange={() => toggleTranslatorLanguage(language.code)}
                            />
                            {language.name}{!language.isActive ? ' — inactive' : ''}
                          </label>
                        );
                      })}
                    </div>
                  )}
                  {form.translatorLanguages.length === 0 && (
                    <p className="m-0 text-[10px] text-rose-700">
                      Select at least one language for this translator.
                    </p>
                  )}
                  {languagesResource.error && (
                    <p className="m-0 text-[10px] text-rose-700" role="alert">
                      Could not load languages: {languagesResource.error.message}
                    </p>
                  )}
                </fieldset>
              )}
              {error && (
                <p className="m-0 text-xs text-rose-700" role="alert">
                  {error}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs"
                  type="button"
                  onClick={closeForm}
                  disabled={busy}
                >
                  Cancel
                </button>
                <button
                  className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50"
                  type="submit"
                  disabled={
                    busy ||
                    form.roles.length === 0 ||
                    (form.roles.includes('TRANSLATOR') && form.translatorLanguages.length === 0)
                  }
                >
                  {busy ? 'Saving…' : editing ? 'Save changes' : 'Create account'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {passwordTarget && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !busy) {
              setPasswordTarget(null);
              setError('');
            }
          }}
        >
          <section
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="password-reset-title"
          >
            <h2 id="password-reset-title" className="mb-2 mt-0 font-serif text-xl font-medium">
              Reset password
            </h2>
            <p className="mb-4 text-xs text-slate-500">
              Reset the password for {passwordTarget.email}. This revokes their active sessions.
            </p>
            <form className="grid gap-4" onSubmit={resetPassword}>
              <FormField
                id="reset-password"
                label="New temporary password"
                type="password"
                autoComplete="new-password"
                required
                minLength={4}
                maxLength={128}
                value={password}
                onChange={event => setPassword(event.target.value)}
              />
              <p className="m-0 text-[10px] text-slate-500">
                At least 4 characters. The staff member will need to sign in again.
              </p>
              {error && (
                <p className="m-0 text-xs text-rose-700" role="alert">
                  {error}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs"
                  type="button"
                  onClick={() => {
                    setPasswordTarget(null);
                    setError('');
                  }}
                  disabled={busy}
                >
                  Cancel
                </button>
                <button
                  className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                  type="submit"
                  disabled={busy}
                >
                  {busy ? 'Resetting…' : 'Reset password'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
