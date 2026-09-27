import { useState } from 'react';
import DataTable from '../components/common/DataTable.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { apiRequest } from '../api/client.js';
import { useApiResource } from '../hooks/useApiResource.js';
import { FormField } from '../components/forms/FormField.jsx';

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'am', label: 'Amharic' },
  { code: 'om', label: 'Afaan Oromo' },
  { code: 'ti', label: 'Tigrinya' },
  { code: 'sid', label: 'Sidama' },
  { code: 'ktb', label: 'Kambaata' },
  { code: 'wal', label: 'Wolaita' },
];
const emptyForm = { slug: '', name: '', heading: '', description: '', langCode: 'en', isActive: true, parentCategoryId: '' };
const emptyTranslation = { langCode: 'am', name: '', heading: '', description: '' };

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
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [translationTarget, setTranslationTarget] = useState(null);
  const [translation, setTranslation] = useState(emptyTranslation);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const categories = Array.isArray(resource.data) ? resource.data : [];

  function resetForm() {
    setForm(emptyForm);
    setEditing(null);
    setError('');
  }

  async function saveCategory(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (editing) {
        await apiRequest(`/categories/${editing.id}`, {
          method: 'PUT',
          body: { slug: form.slug, isActive: form.isActive, parentCategoryId: form.parentCategoryId || null },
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
        await apiRequest('/categories', {
          method: 'POST',
          body: {
            slug: form.slug,
            parentCategoryId: form.parentCategoryId || null,
            isActive: form.isActive,
            translations: [
              { langCode: form.langCode, name: form.name, heading: form.heading || null, description: form.description || null },
            ],
          },
        });
      }
      resetForm();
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

  function startSubtopic(topic) {
    resetForm();
    setForm({ ...emptyForm, parentCategoryId: topic.id, slug: `${topic.slug}-new-topic`, name: '' });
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
              setTranslationTarget(category);
              setError('');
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
          onClick={() => {
            resetForm();
            setEditing(null);
            document
              .getElementById('category-form')
              ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }}
        >
          ＋ Root topic
        </button>
      </header>

      {(error || resource.error) && (
        <div
          className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
          role="alert"
        >
          <span>{error || resource.error.message}</span>
          {resource.error && (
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
          {editing ? `Edit ${form.parentCategoryId ? 'subtopic' : 'topic'}` : `Create ${form.parentCategoryId ? 'subtopic' : 'topic'}`}
        </h2>
        <form className="grid gap-4 md:grid-cols-2" onSubmit={saveCategory}>
          <FormField
            id="category-slug"
            label="Unique slug"
            value={form.slug}
            onChange={event => setForm({ ...form, slug: event.target.value })}
            required
            maxLength={100}
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
            placeholder="maternal-health"
            hint="Lowercase letters, numbers, and hyphens."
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
                  heading: existing?.heading ?? '',
                  description: existing?.description ?? '',
                });
              }}
            >
              <option value="en">English</option>
              {editing &&
                LANGUAGES.filter(language => language.code !== 'en').map(language => (
                  <option value={language.code} key={language.code}>
                    {language.label}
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
            label="Heading / question shown when users open this topic"
            value={form.heading}
            onChange={event => setForm({ ...form, heading: event.target.value })}
            maxLength={500}
            placeholder="What would you like to know about this topic?"
            hint="Localized per language, shown above child topic buttons or articles."
          />
          <label className="grid gap-1.5 text-[11px] font-bold text-slate-700">
            Parent topic (leave empty for a root topic)
            <select
              className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs"
              value={form.parentCategoryId}
              onChange={event => setForm({ ...form, parentCategoryId: event.target.value })}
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
              disabled={busy}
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
                  {LANGUAGES.filter(
                    language =>
                      !translationTarget.translations.some(item => item.langCode === language.code)
                  ).map(language => (
                    <option value={language.code} key={language.code}>
                      {language.label} ({language.code})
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
                    LANGUAGES.every(language =>
                      translationTarget.translations.some(item => item.langCode === language.code)
                    )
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
