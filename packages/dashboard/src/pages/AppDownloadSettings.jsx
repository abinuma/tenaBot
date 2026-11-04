import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';
import { useApiResource } from '../hooks/useApiResource.js';
import { useToast } from '../context/ToastContext.jsx';

const EMPTY_COPY = { prompt: '', appStoreLabel: '', playStoreLabel: '' };

export default function AppDownloadSettings() {
  const settingsResource = useApiResource('/app-download-settings/admin', { initialValue: [] });
  const languagesResource = useApiResource('/languages/admin', { initialValue: [] });
  const { showSuccess } = useToast();
  const settings = Array.isArray(settingsResource.data) ? settingsResource.data : [];
  const languages = (Array.isArray(languagesResource.data) ? languagesResource.data : []).filter(
    language => language.isActive
  );
  const [langCode, setLangCode] = useState('');
  const [audienceGender, setAudienceGender] = useState('male');
  const [form, setForm] = useState(EMPTY_COPY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const selectedSetting = settings.find(
    setting => setting.langCode === langCode && setting.audienceGender === audienceGender
  ) ?? settings.find(
    setting => setting.langCode === langCode && setting.audienceGender === 'generic'
  );

  const sortedSettings = [...settings].sort((first, second) => {
    const languageOrder = first.langCode.localeCompare(second.langCode);
    if (languageOrder !== 0) return languageOrder;
    return first.audienceGender.localeCompare(second.audienceGender);
  });

  useEffect(() => {
    if (languages.length && !languages.some(language => language.code === langCode)) {
      setLangCode(languages[0].code);
    }
  }, [languages, langCode]);

  useEffect(() => {
    setForm(
      selectedSetting
        ? {
            prompt: selectedSetting.prompt,
            appStoreLabel: selectedSetting.appStoreLabel,
            playStoreLabel: selectedSetting.playStoreLabel,
          }
        : EMPTY_COPY
    );
  }, [selectedSetting]);

  async function saveSettings(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/app-download-settings/admin/${langCode}/${audienceGender}`, {
        method: 'PUT',
        body: {
          prompt: form.prompt,
          appStoreLabel: form.appStoreLabel,
          playStoreLabel: form.playStoreLabel,
        },
      });
      await settingsResource.reload();
      showSuccess('App download settings saved');
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <h2 className="m-0 font-serif text-2xl font-medium text-ink">App download button</h2>
        <p className="mb-0 mt-2 max-w-2xl text-sm leading-relaxed text-slate-500">
          Set the message and button labels for each sex. Categories with app buttons use their
          sex targeting to show the matching option.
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
            Sex
            <select
              className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs"
              value={audienceGender}
              onChange={event => {
                setAudienceGender(event.target.value);
                setError('');
              }}
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </label>

          <label className="grid gap-1.5 text-[11px] font-bold text-slate-700">
            App download message
            <textarea
              className="min-h-24 w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-normal text-ink"
              maxLength={500}
              required
              value={form.prompt}
              onChange={event => setForm({ ...form, prompt: event.target.value })}
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-[11px] font-bold text-slate-700">
              App Store button label
              <input
                className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-normal text-ink"
                maxLength={50}
                required
                value={form.appStoreLabel}
                onChange={event => setForm({ ...form, appStoreLabel: event.target.value })}
              />
            </label>
            <label className="grid gap-1.5 text-[11px] font-bold text-slate-700">
              Google Play button label
              <input
                className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-normal text-ink"
                maxLength={50}
                required
                value={form.playStoreLabel}
                onChange={event => setForm({ ...form, playStoreLabel: event.target.value })}
              />
            </label>
          </div>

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
              {busy ? 'Saving…' : 'Save app download copy'}
            </button>
          </div>
        </form>
      </section>

      <section className="max-w-5xl overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3 sm:px-5">
          <h2 className="m-0 text-sm font-bold text-ink">Saved app download messages</h2>
        </div>
        {settingsResource.loading ? (
          <p className="m-0 px-4 py-5 text-xs text-slate-500 sm:px-5">Loading saved messages…</p>
        ) : sortedSettings.length === 0 ? (
          <p className="m-0 px-4 py-5 text-xs text-slate-500 sm:px-5">No app download messages saved yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {sortedSettings.map(setting => (
              <div
                className="grid gap-3 px-4 py-4 sm:grid-cols-[7rem_7rem_minmax(0,1fr)_auto] sm:items-center sm:px-5"
                key={`${setting.langCode}-${setting.audienceGender}`}
              >
                <span className="text-xs font-bold text-slate-700">
                  {setting.language?.name ?? setting.langCode.toUpperCase()}
                </span>
                <span className="text-xs text-slate-600">
                  {setting.audienceGender[0].toUpperCase() + setting.audienceGender.slice(1)}
                </span>
                <p className="m-0 line-clamp-2 text-xs leading-relaxed text-slate-600">
                  {setting.prompt}
                </p>
                <button
                  className="min-h-9 rounded-lg border border-slate-200 px-3 text-xs font-bold text-brand-700 hover:bg-brand-50"
                  type="button"
                  onClick={() => {
                    setLangCode(setting.langCode);
                    if (setting.audienceGender === 'male' || setting.audienceGender === 'female') {
                      setAudienceGender(setting.audienceGender);
                    }
                    setForm({
                      prompt: setting.prompt,
                      appStoreLabel: setting.appStoreLabel,
                      playStoreLabel: setting.playStoreLabel,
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
