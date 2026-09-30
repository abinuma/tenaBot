import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import DataTable from '../components/common/DataTable.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { apiRequest } from '../api/client.js';
import { useApiResource } from '../hooks/useApiResource.js';
import { FormField } from '../components/forms/FormField.jsx';

const emptyForm = {
  slug: '', name: '', heading: '', description: '', langCode: 'en', isActive: true,
  parentCategoryId: '', actionType: 'TOPIC', targetAgeGroups: [], targetGenders: [], targetReligions: [],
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

function categoryTrail(category, categories) {
  if (!category) return [];
  const byId = new Map(categories.map(item => [item.id, item]));
  const trail = [];
  const seen = new Set();
  for (let current = category; current && !seen.has(current.id); current = byId.get(current.parentCategoryId)) {
    trail.push(current);
    seen.add(current.id);
  }
  return trail.reverse();
}

function categoryLabel(category) {
  return category.translations?.find(item => item.langCode === 'en')?.name
    ?? category.translations?.[0]?.name
    ?? category.slug;
}

function editFormValues(category) {
  const firstTranslation = category.translations[0] ?? {
    langCode: 'en', name: '', description: '',
  };
  return {
    slug: category.slug,
    name: firstTranslation.name,
    heading: firstTranslation.heading ?? '',
    description: firstTranslation.description ?? '',
    langCode: firstTranslation.langCode,
    isActive: category.isActive,
    parentCategoryId: category.parentCategoryId ?? '',
    actionType: category.actionType ?? 'TOPIC',
    targetAgeGroups: category.targetAgeGroups ?? [],
    targetGenders: category.targetGenders ?? [],
    targetReligions: category.targetReligions ?? [],
  };
}

export default function Categories() {
  const { categoryId } = useParams();
  const navigate = useNavigate();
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
  const [formOpen, setFormOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const handledRoute = useRef(categoryId ?? 'root');
  const openedAppDownloadRoute = useRef(null);
  const categories = Array.isArray(resource.data) ? resource.data : [];
  const selectedCategory = categoryId ? categories.find(category => category.id === categoryId) : null;
  const isAppDownloadPage = selectedCategory?.actionType === 'APP_DOWNLOAD';
  const selectedTrail = categoryTrail(selectedCategory, categories);
  const hasAppDownloadSibling = Boolean(form.parentCategoryId && categories.some(category =>
    category.parentCategoryId === form.parentCategoryId
      && category.actionType === 'APP_DOWNLOAD'
      && category.id !== editing?.id
  ));
  const visibleCategories = categoryId
    ? categories.filter(category => category.parentCategoryId === categoryId)
    : categories.filter(category => !category.parentCategoryId);
  useEffect(() => {
    if (!successMessage) return undefined;
    const timeout = window.setTimeout(() => setSuccessMessage(''), 4000);
    return () => window.clearTimeout(timeout);
  }, [successMessage]);
  const languages = Array.isArray(languagesResource.data) ? languagesResource.data : [];
  const activeLanguages = languages.filter(language => language.isActive);
  const ageGroups = (Array.isArray(ageGroupsResource.data) ? ageGroupsResource.data : []).filter(option => option.isActive);
  const religions = (Array.isArray(religionsResource.data) ? religionsResource.data : []).filter(option => option.isActive);
  const selectedParent = categories.find(category => category.id === form.parentCategoryId) ?? null;
  const parentAgeGroups = selectedParent?.targetAgeGroups ?? [];
  const parentGenders = selectedParent?.targetGenders ?? [];
  const parentReligions = selectedParent?.targetReligions ?? [];
  const childHasOutOfParentTargets = Boolean(selectedParent) && (
    (parentAgeGroups.length > 0 && (!form.targetAgeGroups.length || form.targetAgeGroups.some(code => !parentAgeGroups.includes(code))))
    || (parentGenders.length > 0 && (!form.targetGenders.length || form.targetGenders.some(code => !parentGenders.includes(code))))
    || (parentReligions.length > 0 && (!form.targetReligions.length || form.targetReligions.some(code => !parentReligions.includes(code))))
  );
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
    category.actionType !== 'APP_DOWNLOAD'
      && (category.parentCategoryId ?? '') === form.parentCategoryId
      && matchesAudience(category, form)
      && category.translations.some(item => item.langCode === form.langCode && item.heading?.trim())
  );

  function findMatchingHeading(values) {
    const match = categories.find(category =>
      category.actionType !== 'APP_DOWNLOAD'
        && (category.parentCategoryId ?? '') === values.parentCategoryId
        && matchesAudience(category, values)
        && category.translations.some(item => item.langCode === values.langCode && item.heading?.trim())
    );
    return match?.translations.find(item => item.langCode === values.langCode && item.heading?.trim())?.heading;
  }

  function createFormValues(parentCategoryId = '', fallback = {}) {
    const defaults = lastCreateDefaults ?? fallback;
    const parent = categories.find(category => category.id === parentCategoryId);
    const constrainDefaults = (values, parentValues) => {
      const selected = values ?? [];
      if (!parentValues?.length) return [...selected];
      const withinParent = selected.filter(code => parentValues.includes(code));
      // Empty means unrestricted in the data model. For a restricted parent, use
      // the parent's full set when there is no usable narrower default.
      return withinParent.length ? withinParent : [...parentValues];
    };
    return {
      ...emptyForm,
      langCode: defaults.langCode ?? activeLanguages[0]?.code ?? 'en',
      parentCategoryId,
      targetAgeGroups: constrainDefaults(defaults.targetAgeGroups, parent?.targetAgeGroups),
      targetGenders: constrainDefaults(defaults.targetGenders, parent?.targetGenders),
      targetReligions: constrainDefaults(defaults.targetReligions, parent?.targetReligions),
      heading: defaults.heading ?? '',
    };
  }

  function constrainTargetsToParent(values, parentCategoryId) {
    const parent = categories.find(category => category.id === parentCategoryId);
    if (!parent) return values;
    const constrain = (selected, allowed) => {
      if (!allowed?.length) return selected;
      const withinParent = selected.filter(code => allowed.includes(code));
      return withinParent.length ? withinParent : [...allowed];
    };
    return {
      ...values,
      targetAgeGroups: constrain(values.targetAgeGroups, parent.targetAgeGroups),
      targetGenders: constrain(values.targetGenders, parent.targetGenders),
      targetReligions: constrain(values.targetReligions, parent.targetReligions),
    };
  }

  function resetForm() {
    setForm({ ...emptyForm, langCode: activeLanguages[0]?.code ?? 'en' });
    setEditing(null);
    setError('');
    setFieldErrors({});
    setFormOpen(false);
  }

  function mapApiErrors(apiError) {
    const mapped = {};
    const details = Array.isArray(apiError.details) ? apiError.details : [];
    for (const detail of details) {
      const path = String(detail.field ?? detail.path ?? '').replace(/^body\./, '');
      const translationMatch = path.match(/translations\.\d+\.(name|heading|description|langCode)$/);
      const field = translationMatch?.[1] ?? path.split('.').at(-1);
      if (['slug', 'name', 'heading', 'description', 'langCode', 'parentCategoryId', 'actionType', 'isActive', 'targetAgeGroups', 'targetGenders', 'targetReligions'].includes(field)) {
        mapped[field] = detail.message ?? apiError.message;
      }
    }
    setFieldErrors(mapped);
    setError(Object.keys(mapped).length ? '' : apiError.message);
  }

  function updateAudienceTarget(field, code) {
    const current = form[field];
    const parentValuesByField = {
      targetAgeGroups: parentAgeGroups,
      targetGenders: parentGenders,
      targetReligions: parentReligions,
    };
    if (current.includes(code) && current.length === 1 && parentValuesByField[field].length > 0) {
      // An empty child list means unrestricted, so retain at least one parent value.
      return;
    }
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
    setFieldErrors({});
    let retainedDefaults = null;
    try {
      if (editing) {
        await apiRequest(`/categories/${editing.id}`, {
          method: 'PUT',
          body: {
            slug: form.slug,
            isActive: form.isActive,
            parentCategoryId: form.parentCategoryId || null,
            actionType: form.actionType,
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
              heading: form.actionType === 'TOPIC' ? form.heading || null : null,
              description: form.description || null,
            },
          });
        } else {
          await apiRequest(`/categories/${editing.id}/translations`, {
            method: 'POST',
            body: {
              langCode: form.langCode,
              name: form.name,
              heading: form.actionType === 'TOPIC' ? form.heading || null : null,
              description: form.description || null,
            },
          });
        }
      } else {
        const createdTopicType = form.parentCategoryId ? 'Subtopic' : 'Root topic';
        retainedDefaults = {
          langCode: form.langCode,
          heading: form.actionType === 'TOPIC' ? form.heading : '',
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
            actionType: form.actionType,
            targetAgeGroups: form.targetAgeGroups,
            targetGenders: form.targetGenders,
            targetReligions: form.targetReligions,
            translations: [
              { langCode: form.langCode, name: form.name, heading: form.actionType === 'TOPIC' ? form.heading || null : null, description: form.description || null },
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
      mapApiErrors(saveError);
    } finally {
      setBusy(false);
    }
  }

  function startEdit(category) {
    setEditing(category);
    setForm(editFormValues(category));
    setError('');
    setFieldErrors({});
    setFormOpen(true);
  }

  useEffect(() => {
    const routeKey = categoryId ?? 'root';
    if (handledRoute.current !== routeKey) {
      handledRoute.current = routeKey;
      openedAppDownloadRoute.current = null;
      setEditing(null);
      setForm(emptyForm);
      setFormOpen(false);
      setTranslationTarget(null);
      setError('');
      setFieldErrors({});
    }

    if (!categoryId || !selectedCategory) return;
    const selectedRouteKey = `${categoryId}:${selectedCategory.actionType}`;
    if (openedAppDownloadRoute.current === selectedRouteKey) return;
    openedAppDownloadRoute.current = selectedRouteKey;
    if (selectedCategory.actionType === 'APP_DOWNLOAD') {
      setEditing(selectedCategory);
      setForm(editFormValues(selectedCategory));
      setFormOpen(true);
    }
  }, [categoryId, selectedCategory]);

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
      if (category.id === categoryId) {
        navigate(category.parentCategoryId ? `/categories/${category.parentCategoryId}` : '/categories');
      }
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
      setFieldErrors({});
      await resource.reload();
    } catch (saveError) {
      mapApiErrors(saveError);
    } finally {
      setBusy(false);
    }
  }

  function startAddingTranslation(category) {
    const language = activeLanguages.find(item =>
      !category.translations.some(translationItem => translationItem.langCode === item.code)
    );
    setTranslationTarget(category);
    setFormOpen(false);
    setTranslation({ ...emptyTranslation, langCode: language?.code ?? '' });
    setError('');
    setFieldErrors({});
  }

  function startSubtopic(topic) {
    setEditing(null);
    setError('');
    setFieldErrors({});
    setFormOpen(true);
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
  }

  function startRootTopic() {
    setEditing(null);
    setError('');
    setFieldErrors({});
    setFormOpen(true);
    setForm(createFormValues());
  }

  useEffect(() => {
    if (formOpen) document.getElementById('category-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [formOpen]);

  const columns = [
    {
      key: 'slug',
      label: 'Topic / subtopic',
      render: category => (
        <>
          <strong className="block text-xs font-semibold text-slate-700" style={{ paddingLeft: `${topicDepth(category, categories) * 12}px` }}>
            <Link className="text-brand-700 hover:underline" to={`/categories/${category.id}`}>{category.slug}</Link>
          </strong>
          {category.parent?.slug && <span className="block text-[10px] text-slate-400" style={{ paddingLeft: `${topicDepth(category, categories) * 12}px` }}>Under {category.parent.slug}</span>}
          <span className="text-[10px] text-slate-400">
            {category.translations.length} translation
            {category.translations.length === 1 ? '' : 's'}
          </span>
          {category.actionType === 'APP_DOWNLOAD' && (
            <span className="mt-1 inline-flex rounded-full bg-sky-50 px-2 py-0.5 text-[9px] font-semibold text-sky-700">
              App download action
            </span>
          )}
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
          {selectedCategory && <button className="mb-2 block text-xs font-semibold text-brand-700 hover:underline" type="button" onClick={() => navigate(selectedCategory.parentCategoryId ? `/categories/${selectedCategory.parentCategoryId}` : '/categories')}>← Back to {selectedCategory.parentCategoryId ? 'parent topic' : 'all root topics'}</button>}
          <p className="mb-1 text-[9px] font-extrabold tracking-[1.6px] text-brand-600">
            {selectedCategory ? 'TOPIC MANAGEMENT' : 'CONTENT STRUCTURE'}
          </p>
          <h1 className="m-0 font-serif text-3xl font-medium text-ink">{selectedCategory?.translations?.[0]?.name ?? 'Categories'}</h1>
          <p className="mb-0 mt-2 text-xs text-slate-500">
            {selectedCategory ? isAppDownloadPage
              ? `Manage this app download option. Slug: ${selectedCategory.slug}`
              : `Manage this topic, its translations, and its child topics. Slug: ${selectedCategory.slug}`
              : 'Manage root topics. Open a topic to manage its child topics and translations.'}
          </p>
          {selectedCategory && <nav className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5" aria-label="Topic hierarchy">
            <p className="mb-1 text-[9px] font-bold uppercase tracking-wide text-slate-400">Topic location</p>
            {selectedTrail.length === 1
              ? <p className="m-0 text-xs font-semibold text-slate-700">Root topic/category · {categoryLabel(selectedCategory)}</p>
              : <ol className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 p-0 text-xs">
                {selectedTrail.map((topic, index) => <li className="flex items-center gap-2" key={topic.id}>
                  {index > 0 && <span className="text-slate-400" aria-hidden="true">›</span>}
                  {topic.id === selectedCategory.id
                    ? <span className="font-semibold text-slate-800" aria-current="page">{categoryLabel(topic)}</span>
                    : <Link className="font-medium text-brand-700 hover:underline" to={`/categories/${topic.id}`}>{index === 0 ? `Root category: ${categoryLabel(topic)}` : categoryLabel(topic)}</Link>}
                </li>)}
              </ol>}
          </nav>}
        </div>
        {!selectedCategory && <button
          className="inline-flex min-h-10 items-center rounded-lg bg-brand-600 px-4 text-xs font-bold text-white hover:bg-brand-700"
          type="button"
          onClick={startRootTopic}
        >
          ＋ Root topic
        </button>}
      </header>

      {categoryId && !resource.loading && !selectedCategory && <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900" role="alert"><p className="m-0">This topic could not be found.</p><button className="mt-3 font-semibold text-brand-700 hover:underline" type="button" onClick={() => navigate('/categories')}>Return to root topics</button></section>}

      {selectedCategory && <section className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-4">
        {selectedCategory.actionType !== 'APP_DOWNLOAD' && <button className="rounded-lg bg-brand-600 px-3 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50" type="button" disabled={busy} onClick={() => startSubtopic(selectedCategory)}>＋ Child topic</button>}
        <button className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50" type="button" onClick={() => startEdit(selectedCategory)}>Edit topic</button>
        <button className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50" type="button" onClick={() => startAddingTranslation(selectedCategory)}>Add language</button>
        <button className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50" type="button" disabled={busy} onClick={() => toggleActive(selectedCategory)}>{selectedCategory.isActive ? 'Deactivate' : 'Activate'}</button>
        <button className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50" type="button" disabled={busy} onClick={() => deleteCategory(selectedCategory)}>Delete topic</button>
      </section>}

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

      {(!categoryId || (selectedCategory && !isAppDownloadPage)) && <section className="rounded-xl border border-slate-200 bg-white p-3 sm:p-5">
        <DataTable
          columns={columns}
          rows={visibleCategories}
          loading={resource.loading}
          error={resource.error}
          onRetry={() => resource.reload().catch(() => {})}
          emptyTitle={selectedCategory ? 'No child topics yet' : 'No root topics yet'}
          emptyDescription={selectedCategory ? 'Add a child topic to continue this branch of the topic hierarchy.' : 'Create the first root topic to organize the content library.'}
        />
      </section>}
      {formOpen && (!isAppDownloadPage || editing?.id === selectedCategory.id) && <section
        id="category-form"
        className={`rounded-xl border bg-white p-5 sm:p-6 ${Object.keys(fieldErrors).length || error ? 'border-rose-400 ring-2 ring-rose-100' : 'border-slate-200'}`}
      >
        <h2 className="mb-4 mt-0 font-serif text-xl font-medium text-slate-700">
          {editing
            ? editing.actionType === 'APP_DOWNLOAD' || form.actionType === 'APP_DOWNLOAD'
              ? 'Edit app download button'
              : `Edit ${form.parentCategoryId ? 'subtopic' : 'root topic'}`
            : form.actionType === 'APP_DOWNLOAD'
              ? 'Create app download button'
              : `Create ${form.parentCategoryId ? 'subtopic' : 'root topic'}`}
        </h2>
        <form className="grid gap-4 md:grid-cols-2" onSubmit={saveCategory}>
          <FormField
            id="category-slug"
            label="Slug"
            value={form.slug}
            onChange={event => setForm({ ...form, slug: event.target.value })}
            required
            maxLength={100}
            placeholder="maternal-health"
            hint="Optional identifier for this topic. It can use any language and may be reused by other topics."
            error={fieldErrors.slug}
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
                setFieldErrors({ ...fieldErrors, langCode: undefined });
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
            {fieldErrors.langCode && <small className="text-[10px] text-rose-700" role="alert">{fieldErrors.langCode}</small>}
          </div>
          <FormField
            id="category-name"
            label="Display name"
            value={form.name}
            onChange={event => setForm({ ...form, name: event.target.value })}
            required
            maxLength={150}
            error={fieldErrors.name}
          />
          {form.actionType === 'TOPIC' && <FormField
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
            error={fieldErrors.heading}
          />}
          <label className="grid gap-1.5 text-[11px] font-bold text-slate-700">
            Parent topic (leave empty for a root topic)
            <select
              className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs"
              aria-invalid={Boolean(fieldErrors.parentCategoryId)}
              value={form.parentCategoryId}
              onChange={event => {
                const nextForm = constrainTargetsToParent(
                  { ...form, parentCategoryId: event.target.value },
                  event.target.value
                );
                if (!editing) nextForm.heading = findMatchingHeading(nextForm) ?? '';
                setForm(nextForm);
              }}
            >
              <option value="">No parent — root topic</option>
              {categories.filter(category => category.actionType !== 'APP_DOWNLOAD' && category.id !== editing?.id && (!editing || !isDescendant(category, editing.id, categories))).map(category => (
                <option value={category.id} key={category.id}>{category.slug}</option>
              ))}
            </select>
            {fieldErrors.parentCategoryId && <small className="text-[10px] font-normal text-rose-700" role="alert">{fieldErrors.parentCategoryId}</small>}
          </label>
          <FormField
            id="category-description"
            label="Description (optional)"
            value={form.description}
            onChange={event => setForm({ ...form, description: event.target.value })}
            maxLength={2000}
            error={fieldErrors.description}
          />
          <div className="grid content-start gap-2">
            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={event => setForm({ ...form, isActive: event.target.checked })}
              />
              Active and available to users
            </label>
            {fieldErrors.isActive && <small className="text-[10px] text-rose-700" role="alert">{fieldErrors.isActive}</small>}
            {editing?.actionType !== 'APP_DOWNLOAD' && <label className="flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={form.actionType === 'APP_DOWNLOAD'}
                disabled={hasAppDownloadSibling && form.actionType !== 'APP_DOWNLOAD'}
                onChange={event => setForm({
                  ...form,
                  actionType: event.target.checked ? 'APP_DOWNLOAD' : 'TOPIC',
                  heading: event.target.checked ? '' : form.heading,
                })}
              />
              Show app store / Google Play options
            </label>}
            {hasAppDownloadSibling && <small className="text-[10px] text-amber-700">This parent already has an app download option. Only one is allowed under each topic.</small>}
            {fieldErrors.actionType && <small className="text-[10px] text-rose-700" role="alert">{fieldErrors.actionType}</small>}
          </div>
          <fieldset className={`grid gap-3 rounded-lg border p-3 md:col-span-2 ${fieldErrors.targetAgeGroups || fieldErrors.targetGenders || fieldErrors.targetReligions ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'}`}>
            <legend className="px-1 text-[11px] font-bold text-slate-700">Audience targeting</legend>
            <p className="m-0 text-[10px] text-slate-500">
              An empty group means unrestricted. If the parent restricts a group, select one or more of its allowed values for this child.
              Users must match every selected group. A child can narrow its parent’s audience, but can’t include values the parent excludes. Unrestricted parents allow any child audience.
            </p>
            {childHasOutOfParentTargets && <p className="m-0 text-[10px] font-medium text-amber-700" role="status">
              Choose at least one allowed value for each restricted group and remove any values outside this parent’s audience.
            </p>}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="grid content-start gap-2">
                <strong className="text-[10px] text-slate-600">Age groups</strong>
                {ageGroupChoices.map(option => (
                  <label className="flex items-center gap-2 text-[11px] text-slate-600" key={option.code}>
                    <input type="checkbox" checked={form.targetAgeGroups.includes(option.code)} disabled={!form.targetAgeGroups.includes(option.code) && parentAgeGroups.length > 0 && !parentAgeGroups.includes(option.code)} onChange={() => updateAudienceTarget('targetAgeGroups', option.code)} />
                    {optionLabel(option, form.langCode)}{!option.isActive ? ' (inactive)' : parentAgeGroups.length > 0 && !parentAgeGroups.includes(option.code) && form.targetAgeGroups.includes(option.code) ? ' (outside parent audience)' : ''}
                  </label>
                ))}
                {ageGroupChoices.length === 0 && <span className="text-[10px] text-slate-400">No active age groups configured.</span>}
              </div>
              <div className="grid content-start gap-2">
                <strong className="text-[10px] text-slate-600">Gender</strong>
                {['male', 'female'].map(value => (
                  <label className="flex items-center gap-2 text-[11px] text-slate-600" key={value}>
                    <input type="checkbox" checked={form.targetGenders.includes(value)} disabled={!form.targetGenders.includes(value) && parentGenders.length > 0 && !parentGenders.includes(value)} onChange={() => updateAudienceTarget('targetGenders', value)} />
                    {value === 'male' ? 'Male' : 'Female'}{parentGenders.length > 0 && !parentGenders.includes(value) && form.targetGenders.includes(value) ? ' (outside parent audience)' : ''}
                  </label>
                ))}
              </div>
              <div className="grid content-start gap-2">
                <strong className="text-[10px] text-slate-600">Religion</strong>
                {religionChoices.map(option => (
                  <label className="flex items-center gap-2 text-[11px] text-slate-600" key={option.code}>
                    <input type="checkbox" checked={form.targetReligions.includes(option.code)} disabled={!form.targetReligions.includes(option.code) && parentReligions.length > 0 && !parentReligions.includes(option.code)} onChange={() => updateAudienceTarget('targetReligions', option.code)} />
                    {optionLabel(option, form.langCode)}{!option.isActive ? ' (inactive)' : parentReligions.length > 0 && !parentReligions.includes(option.code) && form.targetReligions.includes(option.code) ? ' (outside parent audience)' : ''}
                  </label>
                ))}
                {religionChoices.length === 0 && <span className="text-[10px] text-slate-400">No active religions configured.</span>}
              </div>
            </div>
            {(fieldErrors.targetAgeGroups || fieldErrors.targetGenders || fieldErrors.targetReligions) && <p className="m-0 text-[10px] text-rose-700" role="alert">{fieldErrors.targetAgeGroups || fieldErrors.targetGenders || fieldErrors.targetReligions}</p>}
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
              {busy ? 'Saving…' : editing ? 'Save changes' : form.actionType === 'APP_DOWNLOAD' ? 'Create app download button' : `Create ${form.parentCategoryId ? 'subtopic' : 'root topic'}`}
            </button>
          </div>
        </form>
      </section>}

      {translationTarget && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setTranslationTarget(null);
          }}
        >
          <section
            className={`w-full max-w-lg rounded-2xl border bg-white p-6 shadow-2xl ${Object.keys(fieldErrors).length ? 'border-rose-400 ring-2 ring-rose-100' : 'border-transparent'}`}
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
                  aria-invalid={Boolean(fieldErrors.langCode)}
                  value={translation.langCode}
                  onChange={event => {
                    setFieldErrors({ ...fieldErrors, langCode: undefined });
                    setTranslation({ ...translation, langCode: event.target.value })
                  }}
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
                {fieldErrors.langCode && <small className="text-[10px] font-normal text-rose-700" role="alert">{fieldErrors.langCode}</small>}
              </label>
              <FormField
                id="new-translation-name"
                label="Translated topic button name"
                required
                value={translation.name}
                onChange={event => setTranslation({ ...translation, name: event.target.value })}
                maxLength={150}
                error={fieldErrors.name}
              />
              <FormField
                id="new-translation-heading"
                label="Heading / question for this language"
                value={translation.heading}
                onChange={event => setTranslation({ ...translation, heading: event.target.value })}
                maxLength={500}
                error={fieldErrors.heading}
              />
              <FormField
                id="new-translation-description"
                label="Description (optional)"
                value={translation.description}
                onChange={event =>
                  setTranslation({ ...translation, description: event.target.value })
                }
                maxLength={2000}
                error={fieldErrors.description}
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
