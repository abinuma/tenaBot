import { useState } from 'react';
import DataTable from '../components/common/DataTable.jsx';
import Pagination from '../components/common/Pagination.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { FormField } from '../components/forms/FormField.jsx';
import { apiRequest, staffApi } from '../api/client.js';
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
  const [magicLinkModal, setMagicLinkModal] = useState(null);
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
        closeForm();
        await resource.reload();
        showSuccess('Staff account updated');
      } else {
        const name = form.name.trim();
        const res = await apiRequest('/staff', {
          method: 'POST',
          body: {
            email: form.email,
            ...(name ? { name } : {}),
            roles: form.roles,
            translatorLanguages: form.roles.includes('TRANSLATOR') ? form.translatorLanguages : [],
            ...(form.password ? { password: form.password } : {}),
          },
        });
        closeForm();
        await resource.reload();

        if (res?.magicLink) {
          setMagicLinkModal({
            email: form.email,
            ...res.magicLink,
          });
          showSuccess('Translator created! Copy their magic login link below.');
        } else {
          showSuccess('Staff account created');
        }
      }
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
      showSuccess(member.isActive ? 'Staff account deactivated & sessions revoked' : 'Staff account activated');
    } catch (changeError) {
      setError(changeError.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateMagicLink(member) {
    setBusy(true);
    setError('');
    try {
      const res = await staffApi.generateMagicLink(member.id);
      setMagicLinkModal({
        email: member.email,
        ...res,
      });
      showSuccess('Generated fresh 24-hour magic login link');
    } catch (err) {
      setError(err.message || 'Could not generate magic link');
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeSessions(member) {
    if (!window.confirm(`Revoke all active sessions for ${member.email}? They will be signed out immediately.`)) {
      return;
    }
    setBusy(true);
    setError('');
    try {
      await staffApi.revokeSessions(member.id);
      showSuccess(`Revoked all active sessions for ${member.email}`);
    } catch (err) {
      setError(err.message || 'Could not revoke sessions');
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
      showSuccess('Password reset successfully');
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
      render: member => {
        const isTranslator = member.roles.includes('TRANSLATOR');
        const isSuperAdmin = member.roles.includes('SUPER_ADMIN');

        return (
          <div className="flex flex-wrap justify-end gap-2">
            <button
              className="text-[10px] font-bold text-brand-700 hover:underline"
              type="button"
              onClick={() => beginEdit(member)}
            >
              Edit
            </button>

            {isTranslator && (
              <button
                className="text-[10px] font-bold text-emerald-700 hover:underline"
                type="button"
                disabled={busy || !member.isActive}
                onClick={() => handleGenerateMagicLink(member)}
              >
                Magic link
              </button>
            )}

            {isSuperAdmin && (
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
            )}

            <button
              className="text-[10px] font-bold text-amber-700 hover:underline disabled:opacity-40"
              type="button"
              disabled={busy}
              onClick={() => handleRevokeSessions(member)}
              title="Invalidate all active sessions"
            >
              Revoke sessions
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
        );
      },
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
          <span>{error || resource.error.message}</span>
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
        rows={staffItems}
        loading={resource.loading}
        error={staffItems.length === 0 ? resource.error : null}
        onRetry={resource.reload}
        emptyMessage="No staff members found."
      />

      <Pagination
        page={pagination.page}
        total={pagination.total}
        limit={pagination.limit}
        onPageChange={page => resource.setFilter('page', page)}
      />

      {/* Staff Form Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !busy) closeForm();
          }}
        >
          <section
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="staff-form-title"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 id="staff-form-title" className="m-0 font-serif text-xl font-medium">
                  {editing ? 'Edit staff member' : 'Add staff member'}
                </h2>
                <p className="m-0 mt-0.5 text-xs text-slate-500">
                  {editing
                    ? `Updating roles and access for ${editing.email}`
                    : 'Create a Super Admin or Translator account.'}
                </p>
              </div>
              <button
                type="button"
                className="text-slate-400 hover:text-slate-600 text-lg font-bold"
                onClick={closeForm}
                disabled={busy}
              >
                ✕
              </button>
            </div>

            <form className="grid gap-4" onSubmit={saveStaff}>
              <FormField
                id="staff-name"
                label="Full name"
                autoComplete="name"
                maxLength={100}
                value={form.name}
                onChange={event => setForm({ ...form, name: event.target.value })}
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

              {/* Password field: required for Super Admin, omitted/passwordless for Translators */}
              {!editing && form.roles.includes('SUPER_ADMIN') && (
                <FormField
                  id="staff-password"
                  label="Super Admin Password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={4}
                  maxLength={128}
                  value={form.password}
                  onChange={event => setForm({ ...form, password: event.target.value })}
                  hint="Use at least 4 characters. Keep this administrator password secure."
                />
              )}

              {!editing && form.roles.includes('TRANSLATOR') && !form.roles.includes('SUPER_ADMIN') && (
                <div className="rounded-lg border border-brand-100 bg-brand-50/60 p-3 text-xs text-brand-900 leading-relaxed">
                  <strong className="block text-[11px] font-bold text-brand-700 mb-0.5">
                    Passwordless Translator Authentication
                  </strong>
                  Translators log in passwordless using secure one-time magic links (20-day persistent sessions). A magic login link will be generated automatically upon account creation for you to copy and share.
                </div>
              )}

              <fieldset className="grid gap-2 rounded-lg border border-slate-200 p-4">
                <legend className="px-1 text-[11px] font-bold text-slate-700">
                  Assigned role
                </legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {ROLES.map(role => (
                    <label
                      className="flex items-center gap-2 text-[11px] text-slate-600 font-medium"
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
                            className="flex items-center gap-2 text-[11px] text-slate-600"
                            key={language.code}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleTranslatorLanguage(language.code)}
                            />
                            <span>
                              {language.name}{' '}
                              <span className="text-[10px] text-slate-400">
                                ({language.code.toUpperCase()})
                              </span>
                            </span>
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
                    (form.roles.includes('SUPER_ADMIN') && !editing && !form.password) ||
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

      {/* Magic Link Share Modal */}
      {magicLinkModal && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !busy) setMagicLinkModal(null);
          }}
        >
          <section
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="magic-link-modal-title"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 id="magic-link-modal-title" className="m-0 font-serif text-xl font-medium text-ink">
                  Translator Magic Login Link
                </h2>
                <p className="m-0 mt-0.5 text-xs text-slate-500">
                  Ready to share with <strong>{magicLinkModal.email}</strong>
                </p>
              </div>
              <button
                type="button"
                className="text-slate-400 hover:text-slate-600 text-lg font-bold"
                onClick={() => setMagicLinkModal(null)}
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 leading-relaxed">
                <span className="font-bold">⏱ 24-Hour One-Time Link:</span> This link expires in 24 hours and is invalidated immediately once used to log in. It creates a persistent <strong>20-day session</strong> for the translator.
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Magic Login Link
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={magicLinkModal.url}
                    className="h-10 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-mono text-slate-700 select-all outline-none"
                    onClick={e => e.target.select()}
                  />
                  <button
                    type="button"
                    className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700 shrink-0"
                    onClick={() => {
                      navigator.clipboard.writeText(magicLinkModal.url);
                      showSuccess('Link copied! Share it via Telegram, WhatsApp, or email.');
                    }}
                  >
                    Copy Link
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 m-0">
                You can copy and send this link through any communication channel (Telegram, WhatsApp, email, SMS, etc.). The translator will be authenticated automatically without a password.
              </p>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                onClick={() => setMagicLinkModal(null)}
              >
                Done
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Password Reset Modal (for Super Admin) */}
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
              Reset admin password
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
