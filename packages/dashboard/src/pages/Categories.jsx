import { useEffect, useState } from 'react';
import DataTable from '../components/common/DataTable.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { apiRequest } from '../api/client.js';
import { useApiResource } from '../hooks/useApiResource.js';
import { FormField } from '../components/forms/FormField.jsx';

const emptyForm = {
  slug: '', name: '', heading: '', description: '', langCode: 'en', isActive: true,
  parentCategoryId: '', targetAgeGroups: [], targetGenders: [], targetReligions: [],
};
const emptyTranslation = { langCode: '', name: '', heading: '', description: '' };

function optionLabel(option, langCode = 'en') {
  const translation = option.translations?.find(item => item.langCode === langCode)
    ?? option.translations?.find(item => item.langCode === 'en')
    ?? option.translations?.[0];
  return translation?.label ?? option.code;
}

function sameValues(left = [], right = []) {
  return left.length === right.length && left.every(value => right.includes(value));
}

function matchesAudience(category, values) {
  return sameValues(category.targetAgeGroups ?? [], values.targetAgeGroups ?? [])
    && sameValues(category.targetGenders ?? [], values.targetGenders ?? [])
    && sameValues(category.targetReligions ?? [], values.targetReligions ?? []);
}

function isDescendant(category, ancestorId, categories) {
  const parents = new Map(categories.map(item => [item.id, item.parentCategoryId]));
  for (let parentId = category.parentCategoryId; parentId; parentId = parents.get(parentId)) {
    if (parentId === ancestorId) return true;
  }
  return false;
}

function topicDepth(category, categories) {
  const parents = new Map(categories.map(item => [item.id, item.parentCategoryId]));
  let depth = 0;
  for (let parentId = category.parentCategoryId; parentId; parentId = parents.get(parentId)) depth++;
  return depth;
}

export default function Categories() {
  const resource = useApiResource('/categories/admin', { initialValue: [] });
  const languagesResource = useApiResource('/languages/admin', { initialValue: [] });
  const ageGroupsResource = useApiResource('/profile-options/age-groups/admin', { initialValue: [] });
  const religionsResource = useApiResource('/profile-options/religions/admin', { initialValue: [] });
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [translationTarget, setTranslationTarget] = useState(null);
  const [translation, setTranslation] = useState(emptyTranslation);
  const [lastCreateDefaults, setLastCreateDefaults] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const categories = Array.isArray(resource.data) ? resource.data : [];
  useEffect(() => {
    if (!successMessage) return undefined;
    const timeout = window.setTimeout(() => setSuccessMessage(''), 4000);
    return () => window.clearTimeout(timeout);
  }, [successMessage]);
  const languages = Array.isArray(languagesResource.data) ? languagesResource.data : [];
  const activeLanguages = languages.filter(language => language.isActive);
  const ageGroups = (Array.isArray(ageGroupsResource.data) ? ageGroupsResource.data : []).filter(option => option.isActive);
  const religions = (Array.isArray(religionsResource.data) ? religionsResource.data : []).filter(option => option.isActive);
  const ageGroupChoices = [
    ...ageGroups,
    ...form.targetAgeGroups.filter(code => !ageGroups.some(option => option.code === code)).map(code => ({
      code, isActive: false, translations: [{ langCode: 'en', label: `${code} (inactive)` }],
    })),
  ];
  const religionChoices = [
    ...religions,
    ...form.targetReligions.filter(code => !religions.some(option => option.code === code)).map(code => ({
      code, isActive: false, translations: [{ langCode: 'en', label: `${code} (inactive)` }],
    })),
  ];
  const formLanguages = editing
    ? [...new Map([
      ...activeLanguages,
      ...editing.translations.map(item => languages.find(language => language.code === item.langCode) ?? {
        code: item.langCode, name: item.langCode, isActive: false,
      }),
    ].map(language => [language.code, language])).values()]
    : activeLanguages;
  const matchingHeadingTopic = !editing && categories.find(category =>
    (category.parentCategoryId ?? '') === form.parentCategoryId
      && matchesAudience(category, form)
      && category.translations.some(item => item.langCode === form.langCode && item.heading?.trim())
  );

  function findMatchingHeading(values) {
    const match = categories.find(category =>
      (category.parentCategoryId ?? '') === values.parentCategoryId
        && matchesAudience(category, values)
        && category.translations.some(item => item.langCode === values.langCode && item.heading?.trim())
    );
    return match?.translations.find(item => item.langCode === values.langCode && item.heading?.trim())?.heading;
  }

  function createFormValues(parentCategoryId = '', fallback = {}) {
    const defaults = lastCreateDefaults ?? fallback;
    return {
      ...emptyForm,
      langCode: defaults.langCode ?? activeLanguages[0]?.code ?? 'en',
      parentCategoryId,
      targetAgeGroups: [...(defaults.targetAgeGroups ?? [])],
      targetGenders: [...(defaults.targetGenders ?? [])],
      targetReligions: [...(defaults.targetReligions ?? [])],
      heading: defaults.heading ?? '',
    };
  }

  function resetForm() {
    setForm({ ...emptyForm, langCode: activeLanguages[0]?.code ?? 'en' });
    setEditing(null);
    setError('');
  }

  function updateAudienceTarget(field, code) {
    const current = form[field];
    const nextForm = {
      ...form,
      [field]: current.includes(code)
        ? current.filter(value => value !== code)
        : [...current, code],
    };
    if (!editing) nextForm.heading = findMatchingHeading(nextForm) ?? '';
    setForm(nextForm);
  }

  async function saveCategory(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    let retainedDefaults = null;
    try {
      if (editing) {
        await apiRequest(`/categories/${editing.id}`, {
          method: 'PUT',
          body: {
            slug: form.slug,
            isActive: form.isActive,
            parentCategoryId: form.parentCategoryId || null,
            targetAgeGroups: form.targetAgeGroups,
            targetGenders: form.targetGenders,
            targetReligions: form.targetReligions,
          },
        });
        const currentTranslation = editing.translations.find(
          item => item.langCode === form.langCode
        );
        if (currentTranslation) {
          await apiRequest(`/categories/${editing.id}/translations/${form.langCode}`, {
            method: 'PUT',
            body: {
              name: form.name,
              heading: form.heading || null,
              description: form.description || null,
            },
          });
        } else {
          await apiRequest(`/categories/${editing.id}/translations`, {
            method: 'POST',
            body: {
              langCode: form.langCode,
              name: form.name,
              heading: form.heading || null,
              description: form.description || null,
            },
          });
        }
      } else {
        const createdTopicType = form.parentCategoryId ? 'Subtopic' : 'Root topic';
        retainedDefaults = {
          langCode: form.langCode,
          heading: form.heading,
          targetAgeGroups: form.targetAgeGroups,
          targetGenders: form.targetGenders,
          targetReligions: form.targetReligions,
        };
        await apiRequest('/categories', {
          method: 'POST',
          body: {
            slug: form.slug,
            parentCategoryId: form.parentCategoryId || null,
            isActive: form.isActive,
            targetAgeGroups: form.targetAgeGroups,
            targetGenders: form.targetGenders,
            targetReligions: form.targetReligions,
            translations: [
              { langCode: form.langCode, name: form.name, heading: form.heading || null, description: form.description || null },
            ],
          },
        });
        setSuccessMessage(`${createdTopicType} “${form.name}” created successfully.`);
      }
      if (editing) resetForm();
      else {
        setLastCreateDefaults(retainedDefaults);
        setEditing(null);
        setForm({ ...emptyForm, ...retainedDefaults, parentCategoryId: form.parentCategoryId });
      }
      await resource.reload();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  }

  function startEdit(category) {
    const firstTranslation = category.translations[0] ?? {
      langCode: 'en',
      name: '',
      description: '',
    };
    setEditing(category);
    setForm({
      slug: category.slug,
      name: firstTranslation.name,
      heading: firstTranslation.heading ?? '',
      description: firstTranslation.description ?? '',
      langCode: firstTranslation.langCode,
      isActive: category.isActive,
      parentCategoryId: category.parentCategoryId ?? '',
      targetAgeGroups: category.targetAgeGroups ?? [],
      targetGenders: category.targetGenders ?? [],
      targetReligions: category.targetReligions ?? [],
    });
    setError('');
  }

  async function toggleActive(category) {
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/categories/${category.id}`, {
        method: 'PUT',
        body: { isActive: !category.isActive },
      });
      await resource.reload();
    } catch (changeError) {
      setError(changeError.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteCategory(category) {
    if (
      !window.confirm(
        `Delete “${category.slug}”? Categories containing content must be deactivated instead.`
      )
    )
      return;
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/categories/${category.id}`, { method: 'DELETE' });
      await resource.reload();
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveTranslation(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/categories/${translationTarget.id}/translations`, {
        method: 'POST',
        body: { ...translation, description: translation.description || null },
      });
      setTranslationTarget(null);
      setTranslation(emptyTranslation);
      await resource.reload();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  }

  function startAddingTranslation(category) {
    const language = activeLanguages.find(item =>
      !category.translations.some(translationItem => translationItem.langCode === item.code)
    );
    setTranslationTarget(category);
    setTranslation({ ...emptyTranslation, langCode: language?.code ?? '' });
    setError('');
  }

  function startSubtopic(topic) {
    setEditing(null);
    setError('');
    setForm({
      ...createFormValues(topic.id, {
        langCode: form.langCode || activeLanguages[0]?.code || 'en',
        heading: topic.translations?.find(item => item.langCode === form.langCode)?.heading ?? '',
        targetAgeGroups: topic.targetAgeGroups ?? [],
        targetGenders: topic.targetGenders ?? [],
        targetReligions: topic.targetReligions ?? [],
      }),
      slug: `${topic.slug}-new-topic`,
    });
    document.getElementById('category-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function startRootTopic() {
    setEditing(null);
    setError('');
    setForm(createFormValues());
    document.getElementById('category-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  const columns = [
    {
      key: 'slug',
      label: 'Topic / subtopic',
      render: category => (
        <>
          <strong className="block text-xs font-semibold text-slate-700" style={{ paddingLeft: `${topicDepth(category, categories) * 12}px` }}>
            {category.parentCategoryId ? '↳ ' : ''}{category.slug}
          </strong>
          {category.parent?.slug && <span className="block text-[10px] text-slate-400" style={{ paddingLeft: `${topicDepth(category, categories) * 12}px` }}>Under {category.parent.slug}</span>}
          <span className="text-[10px] text-slate-400">
            {category.translations.length} translation
            {category.translations.length === 1 ? '' : 's'}
          </span>
        </>
      ),
    },
    {
      key: 'translations',
      label: 'Names',
      render: category => (
        <div className="flex flex-wrap gap-1.5">
          {category.translations.map(item => (
            <span
              className="rounded-md bg-slate-100 px-2 py-1 text-[10px] text-slate-600"
              key={item.langCode}
            >
              {item.langCode.toUpperCase()}: {item.name}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'isActive',
      label: 'Status',
      render: category => <StatusBadge status={category.isActive ? 'ACTIVE' : 'INACTIVE'} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: category => (
        <div className="flex justify-end gap-2">
          <button
            className="text-[10px] font-bold text-brand-700 hover:underline disabled:opacity-40"
            type="button"
            disabled={busy}
            onClick={() => startSubtopic(category)}
          >
            ＋ Child topic
          </button>
          <button
            className="text-[10px] font-bold text-brand-700 hover:underline"
            type="button"
            onClick={() => startEdit(category)}
          >
            Edit
          </button>
          <button
            className="text-[10px] font-bold text-brand-700 hover:underline"
            type="button"
            onClick={() => {
              startAddingTranslation(category);
            }}
          >
            Add language
          </button>
          <button
            className="text-[10px] font-bold text-slate-500 hover:underline disabled:opacity-50"
            type="button"
            disabled={busy}
            onClick={() => toggleActive(category)}
          >
            {category.isActive ? 'Deactivate' : 'Activate'}
          </button>
          <button
            className="text-[10px] font-bold text-rose-700 hover:underline disabled:opacity-50"
            type="button"
            disabled={busy}
            onClick={() => deleteCategory(category)}
          >
            Delete
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {successMessage && (
        <div
          className="fixed right-4 top-4 z-50 flex max-w-[calc(100vw-2rem)] items-start gap-3 rounded-xl border-2 border-emerald-700 bg-emerald-600 px-5 py-4 text-sm font-medium text-white shadow-2xl ring-4 ring-emerald-200 sm:right-6 sm:top-6 sm:max-w-md"
          role="status"
          aria-live="polite"
        >
          <span className="mt-0.5 font-bold text-white" aria-hidden="true">✓</span>
          <span className="flex-1 leading-relaxed">{successMessage}</span>
          <button
            className="text-white/80 hover:text-white"
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setSuccessMessage('')}
          >
            ×
          </button>
        </div>
      )}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-1 text-[9px] font-extrabold tracking-[1.6px] text-brand-600">
            CONTENT STRUCTURE
          </p>
          <h1 className="m-0 font-serif text-3xl font-medium text-ink">Categories</h1>
          <p className="mb-0 mt-2 text-xs text-slate-500">
            Manage topics and subtopics, maintain translations, and organize articles under the right subtopic.
          </p>
        </div>
        <button
          className="inline-flex min-h-10 items-center rounded-lg bg-brand-600 px-4 text-xs font-bold text-white hover:bg-brand-700"
          type="button"
          onClick={startRootTopic}
        >
          ＋ Root topic
        </button>
      </header>

      {(error || resource.error || languagesResource.error || ageGroupsResource.error || religionsResource.error) && (
        <div
          className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
          role="alert"
        >
          <span>{error || resource.error?.message || languagesResource.error?.message || ageGroupsResource.error?.message || religionsResource.error?.message}</span>
          {(resource.error || languagesResource.error || ageGroupsResource.error || religionsResource.error) && (
            <button
              className="font-bold text-brand-700"
              type="button"
              onClick={() => resource.reload().catch(() => {})}
            >
              Retry
            </button>
          )}
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-3 sm:p-5">
        <DataTable
          columns={columns}
          rows={categories}
          loading={resource.loading}
          error={resource.error}
          onRetry={() => resource.reload().catch(() => {})}
          emptyTitle="No topics yet"
          emptyDescription="Create the first topic to organize the content library."
        />
      </section>
      <section
        id="category-form"
        className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
      >
        <h2 className="mb-4 mt-0 font-serif text-xl font-medium text-slate-700">
          {editing
            ? `Edit ${form.parentCategoryId ? 'subtopic' : 'root topic'}`
            : `Create ${form.parentCategoryId ? 'subtopic' : 'root topic'}`}
        </h2>
        <form className="grid gap-4 md:grid-cols-2" onSubmit={saveCategory}>
          <FormField
            id="category-slug"
            label="Unique slug"
            value={form.slug}
            onChange={event => setForm({ ...form, slug: event.target.value })}
            required
            maxLength={100}
            placeholder="maternal-health"
            hint="Any language or writing system is accepted. Slugs must be unique (up to 100 characters)."
          />
          <div className="grid gap-1.5">
            <label className="text-[11px] font-bold text-slate-700" htmlFor="category-lang">
              Translation language
            </label>
            <select
              className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs"
              id="category-lang"
              value={form.langCode}
              onChange={event => {
                const existing = editing?.translations.find(
                  item => item.langCode === event.target.value
                );
                setForm({
                  ...form,
                  langCode: event.target.value,
                  name: existing?.name ?? '',
                  heading: existing?.heading ?? (!editing ? findMatchingHeading({ ...form, langCode: event.target.value }) ?? '' : ''),
                  description: existing?.description ?? '',
                });
              }}
            >
              {formLanguages.map(language => (
                <option value={language.code} key={language.code}>
                  {language.name} ({language.code}){language.isActive ? '' : ' — inactive'}
                </option>
              ))}
            </select>
          </div>
          <FormField
            id="category-name"
            label="Display name"
            value={form.name}
            onChange={event => setForm({ ...form, name: event.target.value })}
            required
            maxLength={150}
          />
          <FormField
            id="category-heading"
            label={form.parentCategoryId
              ? 'Heading / question shown when users open this topic'
              : 'Question shown above root topics for matching users'}
            value={form.heading}
            onChange={event => setForm({ ...form, heading: event.target.value })}
            maxLength={500}
            placeholder="What would you like to know about this topic?"
            hint={matchingHeadingTopic
              ? `A matching topic, “${matchingHeadingTopic.slug}”, already uses this question for the selected language and audience.`
              : form.parentCategoryId
              ? 'Localized per language, shown above child topic buttons or articles.'
              : 'Localized per language and shown on the root-topic menu when this topic matches the user’s profile.'}
          />
          <label className="grid gap-1.5 text-[11px] font-bold text-slate-700">
            Parent topic (leave empty for a root topic)
            <select
              className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs"
              value={form.parentCategoryId}
              onChange={event => {
                const nextForm = { ...form, parentCategoryId: event.target.value };
                if (!editing) nextForm.heading = findMatchingHeading(nextForm) ?? '';
                setForm(nextForm);
              }}
            >
              <option value="">No parent — root topic</option>
              {categories.filter(category => category.id !== editing?.id && (!editing || !isDescendant(category, editing.id, categories))).map(category => (
                <option value={category.id} key={category.id}>{category.slug}</option>
              ))}
            </select>
          </label>
          <FormField
            id="category-description"
            label="Description (optional)"
            value={form.description}
            onChange={event => setForm({ ...form, description: event.target.value })}
            maxLength={2000}
          />
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={event => setForm({ ...form, isActive: event.target.checked })}
            />
            Active and available to users
          </label>
          <fieldset className="grid gap-3 rounded-lg border border-slate-200 p-3 md:col-span-2">
            <legend className="px-1 text-[11px] font-bold text-slate-700">Audience targeting</legend>
            <p className="m-0 text-[10px] text-slate-500">
              Leave a group empty to show this topic to everyone. Users must match each selected group.
              A child topic also requires its parent topics to match.
            </p>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="grid content-start gap-2">
                <strong className="text-[10px] text-slate-600">Age groups</strong>
                {ageGroupChoices.map(option => (
                  <label className="flex items-center gap-2 text-[11px] text-slate-600" key={option.code}>
                    <input type="checkbox" checked={form.targetAgeGroups.includes(option.code)} onChange={() => updateAudienceTarget('targetAgeGroups', option.code)} />
                    {optionLabel(option, form.langCode)}{option.isActive ? '' : ' (inactive)'}
                  </label>
                ))}
                {ageGroupChoices.length === 0 && <span className="text-[10px] text-slate-400">No active age groups configured.</span>}
              </div>
              <div className="grid content-start gap-2">
                <strong className="text-[10px] text-slate-600">Gender</strong>
                {['male', 'female'].map(value => (
                  <label className="flex items-center gap-2 text-[11px] text-slate-600" key={value}>
                    <input type="checkbox" checked={form.targetGenders.includes(value)} onChange={() => updateAudienceTarget('targetGenders', value)} />
                    {value === 'male' ? 'Male' : 'Female'}
                  </label>
                ))}
              </div>
              <div className="grid content-start gap-2">
                <strong className="text-[10px] text-slate-600">Religion</strong>
                {religionChoices.map(option => (
                  <label className="flex items-center gap-2 text-[11px] text-slate-600" key={option.code}>
                    <input type="checkbox" checked={form.targetReligions.includes(option.code)} onChange={() => updateAudienceTarget('targetReligions', option.code)} />
                    {optionLabel(option, form.langCode)}{option.isActive ? '' : ' (inactive)'}
                  </label>
                ))}
                {religionChoices.length === 0 && <span className="text-[10px] text-slate-400">No active religions configured.</span>}
              </div>
            </div>
          </fieldset>
          <div className="flex justify-end gap-2 md:col-span-2">
            <button
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              type="button"
              onClick={resetForm}
            >
              Clear
            </button>
            <button
              className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-60"
              type="submit"
              disabled={busy || languagesResource.loading || ageGroupsResource.loading || religionsResource.loading || !formLanguages.length}
            >
              {busy ? 'Saving…' : editing ? 'Save changes' : `Create ${form.parentCategoryId ? 'subtopic' : 'topic'}`}
            </button>
          </div>
        </form>
      </section>

      {translationTarget && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setTranslationTarget(null);
          }}
        >
          <section
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="translation-title"
          >
            <h2 id="translation-title" className="mb-4 mt-0 font-serif text-xl font-medium">
              Add language to {translationTarget.slug}
            </h2>
            <form className="grid gap-4" onSubmit={saveTranslation}>
              <label className="grid gap-1.5 text-[11px] font-bold text-slate-700">
                Language
                <select
                  className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs"
                  value={translation.langCode}
                  onChange={event =>
                    setTranslation({ ...translation, langCode: event.target.value })
                  }
                >
                  {activeLanguages.filter(
                    language =>
                      !translationTarget.translations.some(item => item.langCode === language.code)
                  ).map(language => (
                    <option value={language.code} key={language.code}>
                      {language.name} ({language.code})
                    </option>
                  ))}
                </select>
              </label>
              <FormField
                id="new-translation-name"
                label="Translated topic button name"
                required
                value={translation.name}
                onChange={event => setTranslation({ ...translation, name: event.target.value })}
                maxLength={150}
              />
              <FormField
                id="new-translation-heading"
                label="Heading / question for this language"
                value={translation.heading}
                onChange={event => setTranslation({ ...translation, heading: event.target.value })}
                maxLength={500}
              />
              <FormField
                id="new-translation-description"
                label="Description (optional)"
                value={translation.description}
                onChange={event =>
                  setTranslation({ ...translation, description: event.target.value })
                }
                maxLength={2000}
              />
              {error && (
                <p className="text-xs text-rose-700" role="alert">
                  {error}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs"
                  type="button"
                  onClick={() => setTranslationTarget(null)}
                >
                  Cancel
                </button>
                <button
                  className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                  type="submit"
                  disabled={
                    busy ||
                    activeLanguages.every(language =>
                      translationTarget.translations.some(item => item.langCode === language.code)
                    ) || !translation.langCode
                  }
                >
                  {busy ? 'Saving…' : 'Add translation'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
