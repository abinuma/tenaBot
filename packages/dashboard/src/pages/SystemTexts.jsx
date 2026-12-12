import { useEffect, useMemo, useState } from 'react';
import DataTable from '../components/common/DataTable.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { FormField } from '../components/forms/FormField.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useApiResource } from '../hooks/useApiResource.js';
import { apiRequest } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';

function isButtonKey(key) {
  if (key.startsWith('messages.buttons.')) return true;
  if (key.endsWith('.buttonLabel')) return true;
  if (key.endsWith('.appStoreLabel') || key.endsWith('.playStoreLabel')) return true;
  return false;
}

function getAudienceFamily(key) {
  const match = key.match(/^(appDownload|questionSubmission|rootWelcome)\.(generic|male|female)(\..+)?$/);
  if (!match) return null;
  const prefix = match[1];
  const audience = match[2];
  const suffix = match[3] || '';
  const familyId = `${prefix}${suffix}`;
  return { familyId, audience, prefix, suffix };
}

export default function SystemTexts() {
  const { roles, staff } = useAuth();
  const { showSuccess, showError } = useToast();

  const isSuperAdmin = roles.includes('SUPER_ADMIN');
  const isContentManager = roles.includes('CONTENT_MANAGER');
  const isTranslator = roles.includes('TRANSLATOR');
  const canPublish = isSuperAdmin || isContentManager;

  const languagesResource = useApiResource('/languages/admin', { initialValue: [] });
  const activeLanguages = useMemo(() => {
    const list = Array.isArray(languagesResource.data) ? languagesResource.data : [];
    return list.filter(l => l.isActive);
  }, [languagesResource.data]);

  // Languages available to this user
  const selectableLanguages = useMemo(() => {
    if (canPublish) return activeLanguages;
    if (isTranslator) {
      const assigned = staff?.translatorLanguages || [];
      return activeLanguages.filter(l => assigned.includes(l.code));
    }
    return activeLanguages;
  }, [activeLanguages, canPublish, isTranslator, staff?.translatorLanguages]);

  const [selectedLang, setSelectedLang] = useState('');
  useEffect(() => {
    if (!selectedLang && selectableLanguages.length > 0) {
      const nonEn = selectableLanguages.find(l => l.code !== 'en');
      setSelectedLang(nonEn ? nonEn.code : selectableLanguages[0].code);
    }
  }, [selectableLanguages, selectedLang]);

  // Load distinct keys, English references, and stats
  const keysResource = useApiResource('/system-texts/admin/keys', { initialValue: null });
  const keysData = keysResource.data || { keys: [], englishReference: {}, languageStats: {} };

  // Load translations for the currently selected language
  const [translations, setTranslations] = useState({});
  const [translationsLoading, setTranslationsLoading] = useState(false);

  const loadTranslations = async langCode => {
    if (!langCode) return;
    setTranslationsLoading(true);
    try {
      const res = await apiRequest(`/system-texts/admin?langCode=${langCode}&limit=300`);
      const map = {};
      const list = res?.translations || res?.data || (Array.isArray(res) ? res : []);
      for (const item of list) {
        map[item.key] = item;
      }
      setTranslations(map);
    } catch (err) {
      showError(err.message || 'Failed to load translations');
    } finally {
      setTranslationsLoading(false);
    }
  };

  useEffect(() => {
    if (selectedLang) {
      loadTranslations(selectedLang);
    }
  }, [selectedLang]);

  // Search and narrowed two-way filter (default is 'buttons')
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('buttons');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Edit modal state
  const [editingItem, setEditingItem] = useState(null);
  const [selectedAudience, setSelectedAudience] = useState('generic');
  const [audienceValues, setAudienceValues] = useState({ generic: '', female: '', male: '' });
  const [singleValue, setSingleValue] = useState('');
  const [editStatus, setEditStatus] = useState('PUBLISHED');
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState('');

  // Extract placeholders e.g. {name}, {lang}
  const detectedPlaceholders = useMemo(() => {
    if (!editingItem) return [];
    let enText = '';
    if (editingItem.isMultiAudience) {
      const currentKey = editingItem.keys[selectedAudience] || editingItem.keys.generic;
      enText = keysData.englishReference[currentKey] || editingItem.english || '';
    } else {
      enText = keysData.englishReference[editingItem.key] || editingItem.english || '';
    }
    const matches = enText.match(/\{(\w+)\}/g) || [];
    return [...new Set(matches)];
  }, [editingItem, selectedAudience, keysData.englishReference]);

  function startEdit(row) {
    setEditingItem(row);
    setModalError('');
    const defaultStatus = canPublish ? (row.translation?.status || 'PUBLISHED') : 'UNPUBLISHED';
    setEditStatus(defaultStatus);

    if (row.isMultiAudience) {
      setSelectedAudience('generic');
      setAudienceValues({
        generic: row.translations.generic?.value || '',
        female: row.translations.female?.value || '',
        male: row.translations.male?.value || '',
      });
    } else {
      setSingleValue(row.value || '');
    }
  }

  function closeEdit() {
    setEditingItem(null);
    setSingleValue('');
    setAudienceValues({ generic: '', female: '', male: '' });
    setSelectedAudience('generic');
    setEditStatus('PUBLISHED');
    setModalError('');
  }

  async function handleSave(event) {
    event.preventDefault();
    if (!editingItem || !selectedLang) return;

    setBusy(true);
    setModalError('');
    try {
      if (editingItem.isMultiAudience) {
        const genericVal = audienceValues.generic.trim();
        const femaleVal = audienceValues.female.trim() || genericVal;
        const maleVal = audienceValues.male.trim() || genericVal;

        const batchItems = [
          { key: editingItem.keys.generic, value: genericVal, status: editStatus },
          { key: editingItem.keys.female, value: femaleVal, status: editStatus },
          { key: editingItem.keys.male, value: maleVal, status: editStatus },
        ].filter(i => Boolean(i.key));

        await apiRequest('/system-texts/admin/batch', {
          method: 'POST',
          body: {
            langCode: selectedLang,
            translations: batchItems,
          },
        });
      } else {
        await apiRequest('/system-texts/admin', {
          method: 'POST',
          body: {
            langCode: selectedLang,
            key: editingItem.key,
            value: singleValue.trim(),
            status: editStatus,
          },
        });
      }

      showSuccess(canPublish && editStatus === 'PUBLISHED' ? 'Translation published' : 'Translation saved as draft');
      closeEdit();
      await loadTranslations(selectedLang);
      await keysResource.reload();
    } catch (err) {
      setModalError(err.message || 'Failed to save translation');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleStatus(row) {
    const tr = row.translation;
    if (!canPublish || !tr?.id) return;
    setBusy(true);
    const nextStatus = tr.status === 'PUBLISHED' ? 'UNPUBLISHED' : 'PUBLISHED';
    try {
      if (row.isMultiAudience) {
        const itemsToUpdate = Object.values(row.translations).filter(Boolean);
        await Promise.all(
          itemsToUpdate.map(item =>
            apiRequest(`/system-texts/admin/${item.id}/status`, {
              method: 'PATCH',
              body: { status: nextStatus },
            })
          )
        );
      } else {
        await apiRequest(`/system-texts/admin/${tr.id}/status`, {
          method: 'PATCH',
          body: { status: nextStatus },
        });
      }
      showSuccess(nextStatus === 'PUBLISHED' ? 'Published' : 'Unpublished');
      await loadTranslations(selectedLang);
      await keysResource.reload();
    } catch (err) {
      showError(err.message || 'Failed to update status');
    } finally {
      setBusy(false);
    }
  }

  // Build rows for table (groups multi-audience keys into 1 row, removes separate key column)
  const rows = useMemo(() => {
    const allKeys = keysData.keys || [];
    const familyMap = new Map();
    const regularItems = [];

    for (const key of allKeys) {
      const fam = getAudienceFamily(key);
      if (fam) {
        if (!familyMap.has(fam.familyId)) {
          familyMap.set(fam.familyId, {
            id: fam.familyId,
            isMultiAudience: true,
            type: isButtonKey(key) ? 'buttons' : 'system',
            prefix: fam.prefix,
            suffix: fam.suffix,
            keys: {},
          });
        }
        familyMap.get(fam.familyId).keys[fam.audience] = key;
      } else {
        regularItems.push({
          id: key,
          key,
          isMultiAudience: false,
          type: isButtonKey(key) ? 'buttons' : 'system',
          english: keysData.englishReference[key] || '',
          translation: translations[key] || null,
          value: translations[key]?.value || '',
          status: translations[key] ? translations[key].status : 'MISSING',
        });
      }
    }

    const multiRows = [];
    for (const item of familyMap.values()) {
      const genKey = item.keys.generic || Object.values(item.keys)[0];
      const english = keysData.englishReference[genKey] || '';
      const audienceTranslations = {
        generic: item.keys.generic ? translations[item.keys.generic] : null,
        female: item.keys.female ? translations[item.keys.female] : null,
        male: item.keys.male ? translations[item.keys.male] : null,
      };

      const displayVal =
        audienceTranslations.generic?.value ||
        audienceTranslations.female?.value ||
        audienceTranslations.male?.value ||
        '';

      const presentList = Object.values(audienceTranslations).filter(Boolean);
      let status = 'MISSING';
      if (presentList.length > 0) {
        status = presentList.every(t => t.status === 'PUBLISHED') ? 'PUBLISHED' : 'UNPUBLISHED';
      }

      multiRows.push({
        ...item,
        english,
        translations: audienceTranslations,
        value: displayVal,
        status,
        translation: audienceTranslations.generic || presentList[0] || null,
      });
    }

    return [...multiRows, ...regularItems];
  }, [keysData.keys, keysData.englishReference, translations]);

  // Filtered rows (by Button / System message type, status, and search)
  const filteredRows = useMemo(() => {
    return rows.filter(row => {
      // 1. Two-option Type Filter ('buttons' or 'system')
      if (row.type !== typeFilter) return false;

      // 2. Status filter
      if (statusFilter !== 'ALL' && row.status !== statusFilter) {
        return false;
      }

      // 3. Search
      if (search.trim()) {
        const query = search.toLowerCase();
        const matchesEn = (row.english || '').toLowerCase().includes(query);
        const matchesVal = (row.value || '').toLowerCase().includes(query);
        if (!matchesEn && !matchesVal) return false;
      }

      return true;
    });
  }, [rows, typeFilter, statusFilter, search]);

  // Statistics for selected language
  const stats = useMemo(() => {
    const total = rows.length;
    let translated = 0;
    let published = 0;
    let unpublished = 0;

    for (const row of rows) {
      if (row.value?.trim()) {
        translated++;
        if (row.status === 'PUBLISHED') published++;
        else unpublished++;
      }
    }

    const missing = total - translated;
    const percent = total > 0 ? Math.round((translated / total) * 100) : 0;

    return { total, translated, published, unpublished, missing, percent };
  }, [rows]);

  // Columns definition: 'Text Key' column removed, no new column added
  const columns = [
    {
      key: 'english',
      label: 'English Reference',
      render: row => (
        <div className="max-w-[420px] break-words text-xs text-slate-700">
          {row.english || <span className="italic text-slate-400">None</span>}
        </div>
      ),
    },
    {
      key: 'translation',
      label: `Translation (${selectedLang.toUpperCase()})`,
      render: row => (
        <div className="max-w-[420px] break-words text-xs font-medium text-slate-800">
          {row.value ? (
            row.value
          ) : (
            <span className="italic text-slate-400">Untranslated</span>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: row => {
        if (row.status === 'MISSING') {
          return (
            <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-500">
              MISSING
            </span>
          );
        }
        return <StatusBadge status={row.status} />;
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: row => (
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            className="text-[10px] font-bold text-brand-700 hover:underline disabled:opacity-50"
            disabled={busy}
            onClick={() => startEdit(row)}
          >
            {row.value ? 'Edit' : 'Translate'}
          </button>
          {canPublish && row.translation && (
            <button
              type="button"
              className="text-[10px] font-bold text-slate-500 hover:underline disabled:opacity-50"
              disabled={busy}
              onClick={() => handleToggleStatus(row)}
            >
              {row.translation.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="m-0 font-serif text-3xl font-medium text-ink">Bot text translations</h1>
          <p className="mt-1 text-xs text-slate-500">
            Database-driven UI texts, buttons, and error messages for the Telegram bot.
          </p>
        </div>

        {/* Language switcher */}
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-700" htmlFor="target-lang-select">
            Target language:
          </label>
          <select
            id="target-lang-select"
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-brand-700 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-50"
            value={selectedLang}
            onChange={e => setSelectedLang(e.target.value)}
          >
            {selectableLanguages.map(l => (
              <option key={l.code} value={l.code}>
                {l.name} ({l.code.toUpperCase()})
              </option>
            ))}
          </select>
        </div>
      </header>

      {/* Progress Cards */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Items</p>
          <p className="mt-1 text-xl font-bold text-slate-800">{stats.total}</p>
        </div>
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">Published</p>
          <p className="mt-1 text-xl font-bold text-emerald-700">{stats.published}</p>
        </div>
        <div className="rounded-xl border border-amber-100 bg-amber-50/40 p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-600">Drafts</p>
          <p className="mt-1 text-xl font-bold text-amber-700">{stats.unpublished}</p>
        </div>
        <div className="rounded-xl border border-rose-100 bg-rose-50/40 p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">Missing</p>
          <p className="mt-1 text-xl font-bold text-rose-700">{stats.missing}</p>
        </div>
      </section>

      {/* Filter and Search Bar: Narrowed to 'Buttons' and 'System messages' (Default: Buttons) */}
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <input
            className="h-10 min-w-56 flex-1 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-50"
            placeholder="Search English reference or translation…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />

          {/* Narrowed Filter: Just 'Buttons' and 'System messages' (Default: Buttons) */}
          <select
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-brand-500"
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
          >
            <option value="buttons">Buttons</option>
            <option value="system">System messages</option>
          </select>

          {/* Status filter */}
          <select
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700 outline-none focus:border-brand-500"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All statuses</option>
            <option value="PUBLISHED">Published</option>
            <option value="UNPUBLISHED">Drafts / Unpublished</option>
            <option value="MISSING">Missing translations</option>
          </select>
        </div>
      </section>

      {/* Translations Table: 'Text Key' column removed */}
      <DataTable
        columns={columns}
        rows={filteredRows}
        loading={translationsLoading || keysResource.loading}
        error={keysResource.error}
        onRetry={() => {
          keysResource.reload();
          loadTranslations(selectedLang);
        }}
        emptyTitle={`No ${typeFilter === 'buttons' ? 'buttons' : 'system messages'} match filter`}
        emptyDescription="Try clearing the search or changing the status filter."
        getRowKey={row => row.id}
      />

      {/* Edit/Translate Modal with Audience Selection */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget) closeEdit();
          }}
        >
          <section
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="system-text-modal-title"
          >
            <header className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 id="system-text-modal-title" className="m-0 text-base font-bold text-slate-800">
                  {editingItem.value ? 'Edit Translation' : 'New Translation'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Target: <strong>{selectedLang.toUpperCase()}</strong>
                </p>
              </div>
              <button
                type="button"
                className="grid h-7 w-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                onClick={closeEdit}
                aria-label="Close dialog"
              >
                ✕
              </button>
            </header>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              {/* Audience Selection for texts with multiple audiences */}
              {editingItem.isMultiAudience && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-[11px] font-bold text-slate-700">
                      Audience Variant:
                    </label>
                    <button
                      type="button"
                      className="text-[10px] font-bold text-brand-600 hover:underline"
                      onClick={() => {
                        const currentVal = audienceValues[selectedAudience];
                        setAudienceValues({
                          generic: currentVal,
                          female: currentVal,
                          male: currentVal,
                        });
                        showSuccess('Copied to all audiences');
                      }}
                    >
                      Copy this text to all audiences
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-1">
                    {[
                      { id: 'generic', label: 'General' },
                      { id: 'female', label: 'Female' },
                      { id: 'male', label: 'Male' },
                    ].map(aud => (
                      <button
                        key={aud.id}
                        type="button"
                        onClick={() => setSelectedAudience(aud.id)}
                        className={`rounded-md py-1.5 text-xs font-bold transition-all ${
                          selectedAudience === aud.id
                            ? 'bg-white text-brand-700 shadow-sm border border-slate-200'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {aud.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* English reference */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700">
                  English Reference {editingItem.isMultiAudience ? `(${selectedAudience})` : ''}
                </label>
                <div className="mt-1 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800">
                  {editingItem.isMultiAudience
                    ? keysData.englishReference[editingItem.keys[selectedAudience]] || editingItem.english || (
                        <span className="italic text-slate-400">None defined</span>
                      )
                    : editingItem.english || <span className="italic text-slate-400">None defined</span>}
                </div>
              </div>

              {/* Placeholders note */}
              {detectedPlaceholders.length > 0 && (
                <div className="rounded-lg border border-brand-100 bg-brand-50/50 p-2.5 text-[11px] text-brand-900">
                  <strong>Variables:</strong> Keep these exact placeholder tags in your translation:{' '}
                  {detectedPlaceholders.map(p => (
                    <code key={p} className="mx-0.5 rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold">
                      {p}
                    </code>
                  ))}
                </div>
              )}

              {/* Translation Textarea */}
              <FormField
                id="translation-value"
                label={
                  editingItem.isMultiAudience
                    ? `Translation for ${selectedAudience.toUpperCase()} in ${selectedLang.toUpperCase()}`
                    : `Translation in ${selectedLang.toUpperCase()}`
                }
              >
                {editingItem.isMultiAudience ? (
                  <textarea
                    id="translation-value"
                    rows={4}
                    className="w-full rounded-lg border border-slate-200 p-3 text-xs text-slate-800 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-50"
                    required
                    value={audienceValues[selectedAudience]}
                    onChange={e =>
                      setAudienceValues({
                        ...audienceValues,
                        [selectedAudience]: e.target.value,
                      })
                    }
                    placeholder={`Type ${selectedAudience} translation here…`}
                  />
                ) : (
                  <textarea
                    id="translation-value"
                    rows={4}
                    className="w-full rounded-lg border border-slate-200 p-3 text-xs text-slate-800 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-50"
                    required
                    value={singleValue}
                    onChange={e => setSingleValue(e.target.value)}
                    placeholder={`Type ${selectedLang.toUpperCase()} translation here…`}
                  />
                )}
              </FormField>

              {/* Publication Status Choice for authorized staff */}
              {canPublish ? (
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                    checked={editStatus === 'PUBLISHED'}
                    onChange={e => setEditStatus(e.target.checked ? 'PUBLISHED' : 'UNPUBLISHED')}
                  />
                  Publish immediately (available in bot)
                </label>
              ) : (
                <p className="m-0 text-[10px] text-slate-500">
                  Your translation will be saved as an <strong>Unpublished Draft</strong> and reviewed by a manager.
                </p>
              )}

              {modalError && (
                <p className="m-0 text-xs text-rose-700" role="alert">
                  {modalError}
                </p>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  onClick={closeEdit}
                  disabled={busy}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50"
                  disabled={
                    busy ||
                    (editingItem.isMultiAudience
                      ? !audienceValues[selectedAudience]?.trim() && !audienceValues.generic?.trim()
                      : !singleValue.trim())
                  }
                >
                  {busy ? 'Saving…' : 'Save Translation'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
