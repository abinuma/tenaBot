import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import DataTable from '../components/common/DataTable.jsx';
import Pagination from '../components/common/Pagination.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useApiResource, usePaginatedResource } from '../hooks/useApiResource.js';
import { FormField, TextAreaField } from '../components/forms/FormField.jsx';

const INITIAL_FORM = { categoryId: '', contentType: 'ARTICLE', langCode: 'en', title: '', body: '', mediaUrl: '' };
const WORKFLOW = {
  DRAFT: [
    {
      status: 'UNDER_REVIEW',
      label: 'Submit for review',
      roles: ['CONTENT_MANAGER', 'SUPER_ADMIN'],
    },
  ],
  UNDER_REVIEW: [
    { status: 'APPROVED', label: 'Approve', roles: ['HEALTH_REVIEWER', 'SUPER_ADMIN'] },
    { status: 'REJECTED', label: 'Request changes', roles: ['HEALTH_REVIEWER', 'SUPER_ADMIN'] },
  ],
  APPROVED: [{ status: 'PUBLISHED', label: 'Publish', roles: ['CONTENT_MANAGER', 'SUPER_ADMIN'] }],
  PUBLISHED: [
    { status: 'UNPUBLISHED', label: 'Unpublish', roles: ['CONTENT_MANAGER', 'SUPER_ADMIN'] },
    { status: 'ARCHIVED', label: 'Archive', roles: ['CONTENT_MANAGER', 'SUPER_ADMIN'] },
  ],
  UNPUBLISHED: [
    { status: 'DRAFT', label: 'Return to draft', roles: ['CONTENT_MANAGER', 'SUPER_ADMIN'] },
  ],
};

function titleOf(content, langCode = 'en') {
  return (
    content.translations?.find(item => item.langCode === langCode)?.title ||
    content.translations?.find(item => item.langCode === 'en')?.title ||
    content.translations?.[0]?.title ||
    'Untitled content'
  );
}

export default function Content() {
  const location = useLocation();
  const navigate = useNavigate();
  const { roles, staff } = useAuth();
  const canEdit = roles.includes('CONTENT_MANAGER') || roles.includes('SUPER_ADMIN');
  const canReview = roles.includes('HEALTH_REVIEWER') || roles.includes('SUPER_ADMIN');
  const isScopedTranslator = roles.includes('TRANSLATOR') && !roles.includes('SUPER_ADMIN');
  const translatorLanguages = staff?.translatorLanguages ?? [];
  const [sourceLanguageCode, setSourceLanguageCode] = useState('en');
  const [targetLanguageCode, setTargetLanguageCode] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formMode, setFormMode] = useState('content');
  const [form, setForm] = useState(INITIAL_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const openedPreset = useRef('');
  const list = usePaginatedResource('/content', { initialPage: 1, limit: 10, enabled: true });
  const categoryResource = useApiResource('/categories/admin', {
    enabled: canEdit,
    initialValue: [],
  });
  const languageResource = useApiResource('/languages/admin', { initialValue: [] });
  const languages = Array.isArray(languageResource.data) ? languageResource.data : [];
  const activeLanguages = languages.filter(language => language.isActive);
  const effectiveSourceLanguageCode = activeLanguages.some(language => language.code === sourceLanguageCode)
    ? sourceLanguageCode
    : activeLanguages[0]?.code ?? '';
  const activeTranslatorLanguages = translatorLanguages.filter(code =>
    languages.some(language => language.code === code && language.isActive)
  );
  const translatorTargetLanguages = activeTranslatorLanguages.filter(
    code => code !== effectiveSourceLanguageCode
  );
  const translatorSourceLanguages = activeLanguages.filter(
    language => !activeTranslatorLanguages.includes(language.code)
  );
  const effectiveTargetLanguageCode = translatorTargetLanguages.includes(targetLanguageCode)
    ? targetLanguageCode
    : translatorTargetLanguages[0] ?? '';
  const editingSourceTranslation = editing?.translations?.find(
    item => item.langCode === effectiveSourceLanguageCode
  );
  const categories = Array.isArray(categoryResource.data) ? categoryResource.data : [];
  const contentCategories = categories.filter(category =>
    category.actionType === 'TOPIC'
      && (form.contentType === 'INTRODUCTION' || !category.subcategories?.length)
  );
  const records = list.data?.items ?? [];
  const visibleRecords = useMemo(
    () =>
      records.filter(item => {
        const matchesStatus = !statusFilter || item.status === statusFilter;
        const haystack =
          `${titleOf(item, effectiveSourceLanguageCode)} ${item.category?.slug ?? ''} ${item.translations?.map(t => t.title).join(' ') ?? ''}`.toLowerCase();
        const hasSource = !isScopedTranslator || item.translations?.some(
          translation => translation.langCode === effectiveSourceLanguageCode
        );
        return hasSource && matchesStatus && (!query.trim() || haystack.includes(query.trim().toLowerCase()));
      }),
    [records, statusFilter, query, effectiveSourceLanguageCode, isScopedTranslator]
  );
  const pagination = list.data?.pagination ?? {};

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const presetCategoryId = params.get('categoryId');
    const presetType = params.get('contentType');
    const presetLanguageCode = params.get('langCode');
    const rootLevel = params.get('rootLevel') === 'true';
    const presetKey = `${location.search}`;
    if (
      !canEdit || (!presetCategoryId && !rootLevel) || !['ARTICLE', 'INTRODUCTION'].includes(presetType)
      || (rootLevel && presetType !== 'INTRODUCTION')
      || categoryResource.loading || languageResource.loading || openedPreset.current === presetKey
    ) return;
    const presetCategory = presetCategoryId ? categories.find(category => category.id === presetCategoryId) : null;
    if (presetCategoryId && (!presetCategory || presetCategory.actionType !== 'TOPIC')) return;
    openedPreset.current = presetKey;
    setFormMode('content');
    setEditing(null);
    setForm({
      ...INITIAL_FORM,
      categoryId: presetCategoryId ?? '',
      contentType: presetType,
      langCode: activeLanguages.some(language => language.code === presetLanguageCode)
        ? presetLanguageCode
        : INITIAL_FORM.langCode,
    });
    setFormOpen(true);
  }, [location.search, canEdit, categories, categoryResource.loading, languageResource.loading, activeLanguages]);

  function closeForm() {
    setFormOpen(false);
    setEditing(null);
    setFormMode('content');
    setForm(INITIAL_FORM);
    setError('');
  }

  function beginCreate() {
    setFormMode('content');
    setEditing(null);
    setForm({ ...INITIAL_FORM, categoryId: contentCategories[0]?.id ?? '' });
    setError('');
    setFormOpen(true);
  }

  function beginEdit(item) {
    setFormMode('content');
    const translation =
      item.translations?.find(entry => entry.langCode === 'en') ?? item.translations?.[0];
    setEditing(item);
    setForm({
      categoryId: item.categoryId,
      contentType: item.contentType ?? 'ARTICLE',
      langCode: translation?.langCode ?? 'en',
      title: translation?.title ?? '',
      body: translation?.body ?? '',
      mediaUrl: translation?.mediaUrl ?? '',
    });
    setError('');
    setFormOpen(true);
  }

  function beginTranslation(item, langCode, translation = null) {
    setEditing(item);
    setFormMode('translation');
    setForm({
      categoryId: item.categoryId,
      langCode,
      title: translation?.title ?? '',
      body: translation?.body ?? '',
      mediaUrl: translation?.mediaUrl ?? '',
    });
    setError('');
    setFormOpen(true);
  }

  async function saveContent(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const translationBody = {
        langCode: form.langCode,
        title: form.title,
        body: form.body,
        mediaUrl: form.mediaUrl || null,
      };
      if (formMode === 'translation') {
        const existing = editing.translations?.find(entry => entry.langCode === form.langCode);
        if (existing) {
          await apiRequest(`/translations/content/${editing.id}/${form.langCode}`, {
            method: 'PUT',
            body: { title: form.title, body: form.body, mediaUrl: form.mediaUrl || null },
          });
        } else {
          await apiRequest(`/translations/content/${editing.id}`, {
            method: 'POST',
            body: translationBody,
          });
        }
      } else if (!editing) {
        await apiRequest('/content', {
          method: 'POST',
          body: { categoryId: form.categoryId || null, contentType: form.contentType, translations: [translationBody] },
        });
      } else {
        if (editing.categoryId !== (form.categoryId || null))
          await apiRequest(`/content/${editing.id}`, {
            method: 'PUT',
            body: { categoryId: form.categoryId || null },
          });
        const existing = editing.translations?.find(entry => entry.langCode === form.langCode);
        if (existing) {
          await apiRequest(`/translations/content/${editing.id}/${form.langCode}`, {
            method: 'PUT',
            body: { title: form.title, body: form.body, mediaUrl: form.mediaUrl || null },
          });
        } else {
          await apiRequest(`/translations/content/${editing.id}`, {
            method: 'POST',
            body: translationBody,
          });
        }
      }
      closeForm();
      await list.reload();
      const returnTo = new URLSearchParams(location.search).get('returnTo');
      if (returnTo?.startsWith('/categories/')) navigate(returnTo);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(item, status) {
    const action = WORKFLOW[item.status]?.find(transition => transition.status === status);
    if (!action || !action.roles.some(role => roles.includes(role))) return;
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/content/${item.id}/status`, { method: 'PUT', body: { status } });
      await list.reload();
    } catch (statusError) {
      setError(statusError.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteContent(item) {
    if (!canEdit) return;
    const typeLabel = item.contentType === 'INTRODUCTION' ? 'introductory content' : 'article';
    if (!window.confirm(`Delete this ${typeLabel} “${titleOf(item, effectiveSourceLanguageCode)}” and all of its translations?`)) return;
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/content/${item.id}`, { method: 'DELETE' });
      await list.reload();
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setBusy(false);
    }
  }

  async function changeTranslationStatus(contentId, translation) {
    if (isScopedTranslator && !activeTranslatorLanguages.includes(translation.langCode)) return;
    const transition =
      translation.status === 'DRAFT' &&
      (roles.includes('TRANSLATOR') || roles.includes('SUPER_ADMIN'))
        ? 'UNDER_REVIEW'
        : translation.status === 'UNDER_REVIEW' && canReview
          ? 'APPROVED'
          : translation.status === 'APPROVED' && canEdit
            ? 'PUBLISHED'
            : null;
    if (!transition) return;
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/translations/content/${contentId}/${translation.langCode}/status`, {
        method: 'PUT',
        body: { status: transition },
      });
      await list.reload();
    } catch (statusError) {
      setError(statusError.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeTranslation(item, translation) {
    if (
      !isScopedTranslator ||
      !activeTranslatorLanguages.includes(translation.langCode) ||
      translation.status !== 'DRAFT'
    ) return;
    if (!window.confirm(`Delete the ${translation.langCode.toUpperCase()} draft translation for “${titleOf(item, effectiveSourceLanguageCode)}”?`)) return;
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/translations/content/${item.id}/${translation.langCode}`, {
        method: 'DELETE',
      });
      await list.reload();
    } catch (removeError) {
      setError(removeError.message);
    } finally {
      setBusy(false);
    }
  }

  function translatorTranslationAction(item) {
    if (!effectiveTargetLanguageCode) return null;
    const translation = item.translations?.find(
      entry => entry.langCode === effectiveTargetLanguageCode
    );
    if (!translation) {
      return (
        <button
          className="text-[10px] font-bold text-indigo-700 hover:underline disabled:opacity-40"
          type="button"
          disabled={busy}
          onClick={() => beginTranslation(item, effectiveTargetLanguageCode)}
        >
          Add {effectiveTargetLanguageCode.toUpperCase()} translation
        </button>
      );
    }
    if (translation.status !== 'DRAFT') return null;
    return (
      <span className="flex items-center gap-2" key={`translation-${effectiveTargetLanguageCode}`}>
        <button
          className="text-[10px] font-bold text-indigo-700 hover:underline disabled:opacity-40"
          type="button"
          disabled={busy}
          onClick={() => beginTranslation(item, effectiveTargetLanguageCode, translation)}
        >
          Edit {effectiveTargetLanguageCode.toUpperCase()} draft
        </button>
        <button
          className="text-[10px] font-bold text-rose-700 hover:underline disabled:opacity-40"
          type="button"
          disabled={busy}
          onClick={() => removeTranslation(item, translation)}
        >
          Delete draft
        </button>
      </span>
    );
  }

  const columns = [
    {
      key: 'title',
      label: 'Content',
      render: item => (
        <>
          <strong className="block text-xs font-semibold text-slate-700">{titleOf(item, effectiveSourceLanguageCode)}</strong>
          <span className="text-[10px] text-slate-400">
            {isScopedTranslator
              ? `${effectiveSourceLanguageCode.toUpperCase()} source · ${item.translations?.find(entry => entry.langCode === effectiveTargetLanguageCode)?.status ?? 'target not started'}`
              : `${item.translations?.length ?? 0} translation${item.translations?.length === 1 ? '' : 's'}`}
          </span>
        </>
      ),
    },
    {
      key: 'contentType',
      label: 'Placement',
      render: item => <span className="text-xs text-slate-600">{item.contentType === 'INTRODUCTION' ? 'Introductory content' : 'Article'}</span>,
    },
    { key: 'category', label: 'Category', render: item => item.category?.slug ?? (item.contentType === 'INTRODUCTION' ? 'Root level' : 'Unassigned') },
    {
      key: 'status',
      label: 'Workflow status',
      render: item => <StatusBadge status={item.status} />,
    },
    {
      key: 'updatedAt',
      label: 'Updated',
      render: item =>
        new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(
          new Date(item.updatedAt)
        ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: item => (
        <div className="flex flex-wrap justify-end gap-2">
          {canEdit && <button
            className="text-[10px] font-bold text-brand-700 hover:underline disabled:opacity-40"
            type="button"
            onClick={() => beginEdit(item)}
            disabled={!canEdit}
          >
            Edit
          </button>}
          {canEdit && <button
            className="text-[10px] font-bold text-rose-700 hover:underline disabled:opacity-40"
            type="button"
            onClick={() => deleteContent(item)}
            disabled={busy}
          >
            Delete
          </button>}
          {isScopedTranslator && translatorTranslationAction(item)}
          {(isScopedTranslator
            ? item.translations?.filter(translation => translation.langCode === effectiveTargetLanguageCode)
            : item.translations
          )?.map(translation => {
            if (isScopedTranslator && !activeTranslatorLanguages.includes(translation.langCode)) return null;
            const translationNext =
              translation.status === 'DRAFT' &&
              (roles.includes('TRANSLATOR') || roles.includes('SUPER_ADMIN'))
                ? 'UNDER_REVIEW'
                : translation.status === 'UNDER_REVIEW' && canReview
                  ? 'APPROVED'
                  : translation.status === 'APPROVED' && canEdit
                    ? 'PUBLISHED'
                    : null;
            return translationNext ? (
              <button
                className="text-[10px] font-bold text-indigo-700 hover:underline disabled:opacity-40"
                type="button"
                key={translation.langCode}
                disabled={busy}
                onClick={() => changeTranslationStatus(item.id, translation)}
              >
                {translation.langCode.toUpperCase()}:{' '}
                {translationNext === 'UNDER_REVIEW'
                  ? 'Submit'
                  : translationNext === 'APPROVED'
                    ? 'Review'
                    : 'Publish'}{' '}
                translation
              </button>
            ) : null;
          })}
          {(WORKFLOW[item.status] ?? [])
            .filter(transition => transition.roles.some(role => roles.includes(role)))
            .map(transition => (
              <button
                className="text-[10px] font-bold text-brand-700 hover:underline disabled:opacity-40"
                type="button"
                key={transition.status}
                disabled={busy}
                onClick={() => changeStatus(item, transition.status)}
              >
                {transition.label}
              </button>
            ))}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-1 text-[9px] font-extrabold tracking-[1.6px] text-brand-600">
            HEALTH INFORMATION
          </p>
          <h1 className="m-0 font-serif text-3xl font-medium text-ink">Content library</h1>
          <p className="mb-0 mt-2 text-xs text-slate-500">
            {isScopedTranslator
              ? 'Translate the selected source content into an assigned language and submit the draft for review.'
              : 'Manage content and move it through review and publication.'}
          </p>
        </div>
        {canEdit && (
          <button
            className="inline-flex min-h-10 items-center rounded-lg bg-brand-600 px-4 text-xs font-bold text-white hover:bg-brand-700"
            type="button"
            onClick={beginCreate}
          >
            ＋ Create content
          </button>
        )}
      </header>
      {isScopedTranslator && (
        <section className="grid gap-3 rounded-xl border border-indigo-100 bg-white p-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-[11px] font-bold text-slate-700">
            Translate from
            <select className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs" value={effectiveSourceLanguageCode} onChange={event => setSourceLanguageCode(event.target.value)} disabled={!translatorSourceLanguages.length || formOpen}>
              {translatorSourceLanguages.map(language => <option key={language.code} value={language.code}>{language.name} ({language.code})</option>)}
            </select>
          </label>
          <label className="grid gap-1.5 text-[11px] font-bold text-slate-700">
            Translate into
            <select className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs" value={effectiveTargetLanguageCode} onChange={event => setTargetLanguageCode(event.target.value)} disabled={!translatorTargetLanguages.length || formOpen}>
              {translatorTargetLanguages.map(code => {
                const language = languages.find(item => item.code === code);
                return <option key={code} value={code}>{language?.name ?? code} ({code})</option>;
              })}
            </select>
          </label>
        </section>
      )}
      {isScopedTranslator && !languageResource.loading && activeTranslatorLanguages.length === 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          No active translation languages are assigned to your account. Ask a Super Admin to assign an active language.
        </div>
      )}
      {isScopedTranslator && !languageResource.loading && activeTranslatorLanguages.length > 0 && !translatorTargetLanguages.length && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          The selected source language is also your only assigned target language. Choose another source language or ask a Super Admin to assign a different target language.
        </div>
      )}
      {(error || list.error || categoryResource.error || languageResource.error) && (
        <div
          className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
          role="alert"
        >
          <span>{error || list.error?.message || categoryResource.error?.message || languageResource.error?.message}</span>
          <button
            className="font-bold text-brand-700"
            type="button"
            onClick={() => {
              list.reload().catch(() => {});
              categoryResource.reload().catch(() => {});
              languageResource.reload().catch(() => {});
            }}
          >
            Retry
          </button>
        </div>
      )}
      <section className="rounded-xl border border-slate-200 bg-white p-3 sm:p-5">
        <div className="mb-4 flex flex-wrap gap-2.5">
          <input
            className="min-h-10 min-w-48 flex-1 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-50"
            aria-label="Search current page of content"
            placeholder="Search this page by title or category"
            value={query}
            onChange={event => setQuery(event.target.value)}
          />
          <select
            className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs"
            value={statusFilter}
            onChange={event => setStatusFilter(event.target.value)}
            aria-label="Filter by content status on this page"
          >
            <option value="">All statuses on this page</option>
            {['DRAFT', 'UNDER_REVIEW', 'APPROVED', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED'].map(
              status => (
                <option key={status} value={status}>
                  {status.replaceAll('_', ' ')}
                </option>
              )
            )}
          </select>
        </div>
        <DataTable
          columns={columns}
          rows={visibleRecords}
          loading={list.loading}
          error={list.error}
          onRetry={() => list.reload().catch(() => {})}
          emptyTitle="No content found"
          emptyDescription={
            query || statusFilter
              ? 'Try changing the search or filter.'
              : 'Create the first content item to start the review workflow.'
          }
        />
        <Pagination
          page={pagination.page ?? list.page}
          limit={pagination.limit ?? 10}
          total={pagination.total ?? 0}
          totalPages={pagination.totalPages ?? 0}
          onPageChange={list.setPage}
          label="content items"
        />
      </section>

      {formOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/40 p-4"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget) closeForm();
          }}
        >
          <section
            className="my-6 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="content-form-title"
          >
            <h2
              id="content-form-title"
              className="mb-5 mt-0 font-serif text-2xl font-medium text-slate-700"
            >
              {formMode === 'translation'
                ? `${editing?.translations?.some(item => item.langCode === form.langCode) ? 'Edit' : 'Add'} ${form.langCode.toUpperCase()} translation`
                : editing
                  ? 'Edit content'
                  : form.contentType === 'INTRODUCTION' ? 'Create introductory content' : 'Create article'}
            </h2>
            {formMode === 'content' && form.contentType === 'ARTICLE' && contentCategories.length === 0 ? (
              <div className="rounded-lg border border-amber-100 bg-amber-50 p-4 text-xs text-amber-900">
                Create and activate a category before adding content.
              </div>
            ) : (
              <form className="grid gap-4" onSubmit={saveContent}>
              {formMode === 'content' ? (
                <>
                  {!editing ? <label className="grid gap-1.5 text-[11px] font-bold text-slate-700">
                    Content placement
                    <select
                      className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs"
                      value={form.contentType}
                      onChange={event => {
                        const contentType = event.target.value;
                        const nextCategories = categories.filter(category =>
                          category.actionType === 'TOPIC'
                            && (contentType === 'INTRODUCTION' || !category.subcategories?.length)
                        );
                        setForm({
                          ...form,
                          contentType,
                          categoryId: nextCategories.some(category => category.id === form.categoryId)
                            ? form.categoryId
                            : nextCategories[0]?.id ?? '',
                        });
                      }}
                    >
                      <option value="ARTICLE">Article for a leaf topic</option>
                      <option value="INTRODUCTION">Introductory content for a topic level</option>
                    </select>
                  </label> : <p className="m-0 text-xs text-slate-500">Type: {form.contentType === 'INTRODUCTION' ? 'Introductory content' : 'Article'}</p>}
                  <label className="grid gap-1.5 text-[11px] font-bold text-slate-700">
                    Category
                    <select
                      className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs"
                      required={form.contentType === 'ARTICLE'}
                      value={form.categoryId}
                      onChange={event => setForm({ ...form, categoryId: event.target.value })}
                    >
                      {form.contentType === 'INTRODUCTION' && <option value="">Root level — before root topics</option>}
                      {contentCategories
                        .filter(category => category.isActive || category.id === editing?.categoryId)
                        .map(category => (
                          <option value={category.id} key={category.id}>
                            {category.parentCategoryId ? `↳ ${category.parent?.slug ?? 'Topic'} / ` : ''}{category.slug}
                          </option>
                        ))}
                    </select>
                  </label>
                </>
              ) : (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                    <strong className="block text-slate-700">Source content</strong>
                    <span>{titleOf(editing, effectiveSourceLanguageCode)} · {editing.category?.slug ?? 'Unassigned'}</span>
                    {editingSourceTranslation?.body && (
                      <span className="mt-2 block max-h-40 overflow-y-auto whitespace-pre-wrap rounded-md bg-white p-2 text-[11px] leading-relaxed text-slate-600">
                        {editingSourceTranslation.body}
                      </span>
                    )}
                    {editingSourceTranslation?.mediaUrl && (
                      <a className="mt-2 inline-block text-[11px] font-semibold text-brand-700 hover:underline" href={editingSourceTranslation.mediaUrl} target="_blank" rel="noreferrer">
                        Open source media
                      </a>
                    )}
                  </div>
                )}
                <label className="grid gap-1.5 text-[11px] font-bold text-slate-700">
                  Language
                  {formMode === 'translation' ? (
                    <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-700">
                      {languages.find(language => language.code === form.langCode)?.name ?? form.langCode} ({form.langCode})
                    </span>
                  ) : (
                    <select
                      className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs"
                      value={form.langCode}
                      onChange={event => {
                        const translation = editing?.translations.find(
                          item => item.langCode === event.target.value
                        );
                        setForm({
                          ...form,
                          langCode: event.target.value,
                          title: translation?.title ?? '',
                          body: translation?.body ?? '',
                          mediaUrl: translation?.mediaUrl ?? '',
                        });
                      }}
                    >
                      {languages.filter(language => language.isActive || editing?.translations.some(item => item.langCode === language.code)).map(language => (
                        <option value={language.code} key={language.code}>
                          {language.name} ({language.code})
                          {editing?.translations.some(item => item.langCode === language.code)
                            ? ''
                            : ' — Add translation'}
                        </option>
                      ))}
                    </select>
                  )}
                </label>
                <FormField
                  id="content-title"
                  label="Title"
                  required
                  maxLength={250}
                  value={form.title}
                  onChange={event => setForm({ ...form, title: event.target.value })}
                />
                <TextAreaField
                  id="content-body"
                  label="Content body"
                  required
                  maxLength={20000}
                  rows={8}
                  value={form.body}
                  onChange={event => setForm({ ...form, body: event.target.value })}
                />
                <FormField
                  id="content-media-url"
                  label="Media URL (optional)"
                  type="url"
                  maxLength={2000}
                  value={form.mediaUrl}
                  onChange={event => setForm({ ...form, mediaUrl: event.target.value })}
                  placeholder="https://…"
                />
                {error && (
                  <p className="m-0 text-xs text-rose-700" role="alert">
                    {error}
                  </p>
                )}
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    className="rounded-lg border border-slate-200 px-4 py-2 text-xs"
                    type="button"
                    onClick={closeForm}
                  >
                    Cancel
                  </button>
                  <button
                    className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50"
                    type="submit"
                    disabled={busy}
                  >
                    {busy ? 'Saving…' : formMode === 'translation' ? 'Save translation draft' : editing ? 'Save changes' : 'Create draft'}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
