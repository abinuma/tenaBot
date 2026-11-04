import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';
import { useApiResource } from '../hooks/useApiResource.js';
import { useToast } from '../context/ToastContext.jsx';

const EMPTY_COPY = { buttonLabel: '', confirmationMessage: '' };

export default function QuestionSubmissionSettings() {
  const settingsResource = useApiResource('/question-submission-settings/admin', { initialValue: [] });
  const languagesResource = useApiResource('/languages/admin', { initialValue: [] });
  const { showSuccess } = useToast();
  const settings = Array.isArray(settingsResource.data) ? settingsResource.data : [];
  const languages = (Array.isArray(languagesResource.data) ? languagesResource.data : []).filter(
    language => language.isActive
  );
  const [langCode, setLangCode] = useState('');
  const [form, setForm] = useState(EMPTY_COPY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const selectedSetting = settings.find(setting => setting.langCode === langCode);
  const sortedSettings = [...settings].sort((first, second) => first.langCode.localeCompare(second.langCode));

  useEffect(() => {
    if (languages.length && !languages.some(language => language.code === langCode)) {
      setLangCode(languages[0].code);
    }
  }, [languages, langCode]);

  useEffect(() => {
    setForm(selectedSetting
      ? {
          buttonLabel: selectedSetting.buttonLabel,
          confirmationMessage: selectedSetting.confirmationMessage,
        }
      : EMPTY_COPY);
  }, [selectedSetting]);

  async function saveSettings(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/question-submission-settings/admin/${langCode}`, {
        method: 'PUT',
        body: form,
      });
      await settingsResource.reload();
      showSuccess('Question submission settings saved');
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <h2 className="m-0 font-serif text-2xl font-medium text-ink">Question / idea submission button</h2>
        <p className="mb-0 mt-2 max-w-2xl text-sm leading-relaxed text-slate-500">
          Set the button label and the message users receive after submitting. Categories with the
          submission option enabled use this copy in the selected language.
        </p>
      </header>

      <section className="max-w-2xl rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
        <form className="grid gap-4" onSubmit={saveSettings}>
          <label className="grid gap-1.5 text-[11px] font-bold text-slate-700">
            Language
            <select
              className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs"
              value={langCode}
              onChange={event => {
                setLangCode(event.target.value);
                setError('');
              }}
              disabled={languagesResource.loading || languages.length === 0}
              required
            >
              {languages.map(language => (
                <option key={language.code} value={language.code}>
                  {language.name} ({language.code})
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1.5 text-[11px] font-bold text-slate-700">
            Question / idea button text
            <input
              className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-normal text-ink"
              maxLength={80}
              required
              value={form.buttonLabel}
              onChange={event => setForm({ ...form, buttonLabel: event.target.value })}
            />
          </label>

          <label className="grid gap-1.5 text-[11px] font-bold text-slate-700">
            Message shown after submission
            <textarea
              className="min-h-24 w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-normal text-ink"
              maxLength={2000}
              required
              value={form.confirmationMessage}
              onChange={event => setForm({ ...form, confirmationMessage: event.target.value })}
            />
          </label>

          {(error || settingsResource.error || languagesResource.error) && (
            <p className="m-0 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800" role="alert">
              {error || settingsResource.error?.message || languagesResource.error?.message}
            </p>
          )}
          <div>
            <button
              className="min-h-10 rounded-lg bg-brand-600 px-4 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50"
              type="submit"
              disabled={busy || !langCode || languages.length === 0}
            >
              {busy ? 'Saving…' : 'Save submission text'}
            </button>
          </div>
        </form>
      </section>

      <section className="max-w-5xl overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3 sm:px-5">
          <h2 className="m-0 text-sm font-bold text-ink">Saved submission messages</h2>
        </div>
        {settingsResource.loading ? (
          <p className="m-0 px-4 py-5 text-xs text-slate-500 sm:px-5">Loading saved messages…</p>
        ) : sortedSettings.length === 0 ? (
          <p className="m-0 px-4 py-5 text-xs text-slate-500 sm:px-5">No submission messages saved yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {sortedSettings.map(setting => (
              <div
                className="grid gap-3 px-4 py-4 sm:grid-cols-[8rem_minmax(0,1fr)_auto] sm:items-center sm:px-5"
                key={setting.langCode}
              >
                <span className="text-xs font-bold text-slate-700">
                  {setting.language?.name ?? setting.langCode.toUpperCase()}
                </span>
                <div className="min-w-0">
                  <strong className="block truncate text-xs text-slate-700">{setting.buttonLabel}</strong>
                  <p className="m-0 line-clamp-2 text-xs leading-relaxed text-slate-600">
                    {setting.confirmationMessage}
                  </p>
                </div>
                <button
                  className="min-h-9 rounded-lg border border-slate-200 px-3 text-xs font-bold text-brand-700 hover:bg-brand-50"
                  type="button"
                  onClick={() => {
                    setLangCode(setting.langCode);
                    setForm({
                      buttonLabel: setting.buttonLabel,
                      confirmationMessage: setting.confirmationMessage,
                    });
                    setError('');
                  }}
                >
                  Edit
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
