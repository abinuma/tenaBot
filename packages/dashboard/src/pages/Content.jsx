import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import DataTable from '../components/common/DataTable.jsx';
import Pagination from '../components/common/Pagination.jsx';
import ContentTranslationsModal from '../components/common/ContentTranslationsModal.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useApiResource, usePaginatedResource } from '../hooks/useApiResource.js';
import { FormField, TextAreaField } from '../components/forms/FormField.jsx';
import { translationCount } from '../utils/translationCounts.js';
import {
  hasUntranslatedAncestor,
  HIDDEN_TRANSLATION_MESSAGE,
} from '../utils/translationVisibility.js';
import { formatErrorMessage } from '../utils/formatError.js';

const INITIAL_FORM = {
  categoryId: '',
  contentType: 'ARTICLE',
  langCode: 'en',
  title: '',
  body: '',
  mediaUrl: '',
};
function titleOf(content, langCode = 'en') {
  return (
    content.translations?.find(item => item.langCode === langCode)?.title ||
    content.translations?.find(item => item.langCode === 'en')?.title ||
    content.translations?.[0]?.title ||
    'Untitled content'
  );
}

function exactTitleOf(content, langCode) {
  return content.translations?.find(item => item.langCode === langCode)?.title ?? '';
}

function originalTitleOf(content, fallbackLangCode = 'en') {
  return titleOf(
    content,
    content.sourceLangCode ?? content.translations?.[0]?.langCode ?? fallbackLangCode
  );
}

export default function Content() {
  const location = useLocation();
  const navigate = useNavigate();
  const { roles, staff } = useAuth();
  const { showSuccess } = useToast();
  const canEdit = roles.includes('CONTENT_MANAGER') || roles.includes('SUPER_ADMIN');
  const isScopedTranslator = roles.includes('TRANSLATOR') && !roles.includes('SUPER_ADMIN');
  const translatorLanguages = staff?.translatorLanguages ?? [];
  const [sourceLanguageCode, setSourceLanguageCode] = useState('en');
  const [targetLanguageCode, setTargetLanguageCode] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [translationLanguageFilter, setTranslationLanguageFilter] = useState('');
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formMode, setFormMode] = useState('content');
  const [form, setForm] = useState(INITIAL_FORM);
  const [viewingContent, setViewingContent] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const openedPreset = useRef('');
  const categoryResource = useApiResource('/categories/admin', {
    enabled: canEdit || isScopedTranslator,
    initialValue: [],
  });
  const languageResource = useApiResource('/languages/admin', { initialValue: [] });
  const languages = Array.isArray(languageResource.data) ? languageResource.data : [];
  const activeLanguages = languages.filter(language => language.isActive);
  const effectiveSourceLanguageCode = activeLanguages.some(
    language => language.code === sourceLanguageCode
  )
    ? sourceLanguageCode
    : (activeLanguages[0]?.code ?? '');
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
    : (translatorTargetLanguages[0] ?? '');
  const effectiveTranslationLanguageFilter = isScopedTranslator
    ? effectiveTargetLanguageCode
    : translationLanguageFilter;
  const contentQuery = new URLSearchParams();
  if (statusFilter) contentQuery.set('contentStatus', statusFilter);
  if (effectiveTranslationLanguageFilter) {
    contentQuery.set('translationLangCode', effectiveTranslationLanguageFilter);
  }
  const list = usePaginatedResource(
    `/content${contentQuery.size ? `?${contentQuery.toString()}` : ''}`,
    { initialPage: 1, limit: 10, enabled: true }
  );
  const editingSourceTranslation = editing?.translations?.find(
    item => item.langCode === effectiveSourceLanguageCode
  );
  const categories = Array.isArray(categoryResource.data) ? categoryResource.data : [];
  const contentCategories = categories.filter(
    category =>
      category.actionType === 'TOPIC' &&
      (form.contentType === 'INTRODUCTION' || !category.subcategories?.length)
  );
  const records = list.data?.items ?? [];
  const visibleRecords = useMemo(
    () =>
      records.filter(item => {
        if (item.contentType === 'INTRODUCTION' && !item.categoryId) return false;
        const haystack =
          `${isScopedTranslator ? titleOf(item, effectiveSourceLanguageCode) : originalTitleOf(item, effectiveSourceLanguageCode)} ${item.category?.slug ?? ''} ${item.translations?.map(t => t.title).join(' ') ?? ''}`.toLowerCase();
        const hasSource =
          !isScopedTranslator ||
          item.translations?.some(
            translation => translation.langCode === effectiveSourceLanguageCode
          );
        return hasSource && (!query.trim() || haystack.includes(query.trim().toLowerCase()));
      }),
    [records, query, effectiveSourceLanguageCode, isScopedTranslator]
  );
  const pagination = list.data?.pagination ?? {};

  useEffect(() => {
    list.setPage(1);
  }, [statusFilter, effectiveTranslationLanguageFilter, list.setPage]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const presetCategoryId = params.get('categoryId');
    const presetType = params.get('contentType');
    const presetLanguageCode = params.get('langCode');
    const presetKey = `${location.search}`;
    if (
      !canEdit ||
      !presetCategoryId ||
      !['ARTICLE', 'INTRODUCTION'].includes(presetType) ||
      categoryResource.loading ||
      languageResource.loading ||
      openedPreset.current === presetKey
    )
      return;
    const presetCategory = presetCategoryId
      ? categories.find(category => category.id === presetCategoryId)
      : null;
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
  }, [
    location.search,
    canEdit,
    categories,
    categoryResource.loading,
    languageResource.loading,
    activeLanguages,
  ]);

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
    const wasEditing = Boolean(editing);
    const wasTranslation = formMode === 'translation';
    const translationAlreadyExisted = Boolean(
      editing?.translations?.some(entry => entry.langCode === form.langCode)
    );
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
          body: {
            categoryId: form.categoryId,
            contentType: form.contentType,
            translations: [translationBody],
          },
        });
      } else {
        if (editing.categoryId !== (form.categoryId || null))
          await apiRequest(`/content/${editing.id}`, {
            method: 'PUT',
            body: { categoryId: form.categoryId },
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
      showSuccess(
        wasTranslation
          ? translationAlreadyExisted
            ? 'Translation updated'
            : 'Translation added'
          : wasEditing
            ? 'Content updated'
            : 'Content created'
      );
      const returnTo = new URLSearchParams(location.search).get('returnTo');
      if (returnTo?.startsWith('/categories/')) navigate(returnTo);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(item, status) {
    const allowed =
      roles.includes('SUPER_ADMIN') &&
      ((status === 'PUBLISHED' && item.status === 'DRAFT') ||
        (status === 'DRAFT' && item.status === 'PUBLISHED'));
    if (!allowed) return;
    setBusy(true);
    setError('');
    try {
      const updated = await apiRequest(`/content/${item.id}/status`, {
        method: 'PUT',
        body: { status },
      });
      setViewingContent(current =>
        current?.id === updated.id ? { ...current, ...updated } : current
      );
      setError('');
      await list.reload();
      showSuccess(status === 'PUBLISHED' ? 'Content published' : 'Content moved to draft');
    } catch (statusError) {
      setError(statusError.message);
    } finally {
      setBusy(false);
    }
  }

  async function changeTranslationStatus(contentId, translation) {
    if (isScopedTranslator && !activeTranslatorLanguages.includes(translation.langCode)) return;
    const transition = nextTranslationStatus(translation);
    if (!transition) return;
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/translations/content/${contentId}/${translation.langCode}/status`, {
        method: 'PUT',
        body: { status: transition },
      });
      setViewingContent(current =>
        current?.id === contentId
          ? {
              ...current,
              translations: current.translations.map(item =>
                item.langCode === translation.langCode ? { ...item, status: transition } : item
              ),
            }
          : current
      );
      await list.reload();
      showSuccess(transition === 'PUBLISHED' ? 'Translation published' : 'Translation unpublished');
    } catch (statusError) {
      setError(statusError.message);
    } finally {
      setBusy(false);
    }
  }

  function nextTranslationStatus(translation) {
    if (!roles.includes('SUPER_ADMIN')) return null;
    return translation.status === 'PUBLISHED' ? 'UNPUBLISHED' : 'PUBLISHED';
  }

  async function removeTranslation(item, translation) {
    if (
      !isScopedTranslator ||
      !activeTranslatorLanguages.includes(translation.langCode) ||
      translation.status !== 'UNPUBLISHED'
    )
      return;
    if (
      !window.confirm(
        `Delete the unpublished ${(languages.find(l => l.code === translation.langCode)?.name ?? 'selected language')} translation for “${titleOf(item, effectiveSourceLanguageCode)}”?`
      )
    )
      return;
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/translations/content/${item.id}/${translation.langCode}`, {
        method: 'DELETE',
      });
      setViewingContent(current =>
        current?.id === item.id
          ? {
              ...current,
              translations: current.translations.filter(
                entry => entry.langCode !== translation.langCode
              ),
            }
          : current
      );
      await list.reload();
      showSuccess('Translation deleted');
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
          onClick={() => {
            setViewingContent(null);
            beginTranslation(item, effectiveTargetLanguageCode);
          }}
        >
          Add {effectiveTargetLanguageCode.toUpperCase()} translation
        </button>
      );
    }
    if (translation.status !== 'UNPUBLISHED') return null;
    return (
      <span className="flex items-center gap-2" key={`translation-${effectiveTargetLanguageCode}`}>
        <button
          className="text-[10px] font-bold text-indigo-700 hover:underline disabled:opacity-40"
          type="button"
          disabled={busy}
          onClick={() => beginTranslation(item, effectiveTargetLanguageCode, translation)}
        >
          Edit {effectiveTargetLanguageCode.toUpperCase()} translation
        </button>
        <button
          className="text-[10px] font-bold text-rose-700 hover:underline disabled:opacity-40"
          type="button"
          disabled={busy}
          onClick={() => removeTranslation(item, translation)}
        >
          Delete unpublished translation
        </button>
      </span>
    );
  }

  const columns = [
    {
      key: 'title',
      label: 'Content',
      render: item => {
        const title = effectiveTranslationLanguageFilter
          ? exactTitleOf(item, effectiveTranslationLanguageFilter)
          : isScopedTranslator
            ? titleOf(item, effectiveSourceLanguageCode)
            : originalTitleOf(item, effectiveSourceLanguageCode);
        return (
          <button
            className="block text-left text-xs font-semibold text-slate-700 hover:text-brand-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"
            type="button"
            onClick={() => setViewingContent(item)}
            aria-label={title ? `View ${title} and its translations` : 'View content and its translations'}
          >
            {title}
          </button>
        );
      },
    },
    {
      key: 'translations',
      label: 'Translations',
      render: item => (
        <span className="text-xs font-semibold text-slate-700">
          {translationCount(item.translations, item.sourceLangCode)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="-mx-4 -my-6 flex flex-col gap-6 px-4 py-4 md:hidden">
        <h1 className="m-0 font-serif text-[28px] font-bold leading-[34px] tracking-[-0.25px] text-slate-800">
          Content library
        </h1>

        <section
          aria-label="Content items"
          className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm"
        >
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4">
            <input
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-brand-600 focus:ring-1 focus:ring-brand-600"
              aria-label="Search current page of content"
              placeholder="Search this page by title or category"
              value={query}
              onChange={event => setQuery(event.target.value)}
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-800 outline-none focus:border-brand-600 focus:ring-1 focus:ring-brand-600"
                value={statusFilter}
                onChange={event => setStatusFilter(event.target.value)}
                aria-label="Filter by original article status"
              >
                <option value="">All original articles</option>
                {['DRAFT', 'PUBLISHED'].map(status => (
                  <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>
                ))}
              </select>
              {!isScopedTranslator ? (
                <select
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-800 outline-none focus:border-brand-600 focus:ring-1 focus:ring-brand-600"
                  value={translationLanguageFilter}
                  onChange={event => setTranslationLanguageFilter(event.target.value)}
                  aria-label="Filter by original or translation language"
                >
                  <option value="">All languages</option>
                  {languages.map(language => (
                    <option key={language.code} value={language.code}>{language.name}</option>
                  ))}
                </select>
              ) : (
                <select
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-800 outline-none focus:border-brand-600 focus:ring-1 focus:ring-brand-600"
                  value={effectiveTargetLanguageCode}
                  onChange={event => setTargetLanguageCode(event.target.value)}
                  aria-label="Filter by translation language"
                  disabled={!translatorTargetLanguages.length || formOpen}
                >
                  {translatorTargetLanguages.map(code => (
                    <option key={code} value={code}>
                      {languages.find(language => language.code === code)?.name ?? code}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-6 border-b border-slate-200 px-4 py-2">
            <span className="min-w-0 flex-1 text-[12px] font-bold uppercase tracking-[0.6px] text-slate-400">Content</span>
            <span className="w-24 shrink-0 text-center text-[12px] font-bold uppercase tracking-[0.6px] text-slate-400">Translations</span>
          </div>

          {list.loading && visibleRecords.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-slate-400" role="status">Loading records…</div>
          ) : list.error && visibleRecords.length === 0 ? (
            <div className="p-4" role="alert">
              <p className="m-0 text-xs text-rose-800">{formatErrorMessage(list.error)}</p>
              <button className="mt-2 text-xs font-bold text-brand-700" type="button" onClick={() => list.reload().catch(() => {})}>Try again</button>
            </div>
          ) : visibleRecords.length === 0 ? (
            <p className="m-0 px-4 py-6 text-center text-sm text-slate-600">No matching content items found.</p>
          ) : (
            <div className="divide-y divide-slate-200">
              {visibleRecords.map(item => {
                const title = effectiveTranslationLanguageFilter
                  ? exactTitleOf(item, effectiveTranslationLanguageFilter)
                  : isScopedTranslator
                    ? titleOf(item, effectiveSourceLanguageCode)
                    : originalTitleOf(item, effectiveSourceLanguageCode);
                return (
                  <button
                    key={item.id}
                    className="flex w-full items-center justify-between gap-6 px-4 py-4 text-left transition-colors hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"
                    type="button"
                    onClick={() => setViewingContent(item)}
                    aria-label={title ? `View ${title} and its translations` : 'View content and its translations'}
                  >
                    <span className="min-w-0 flex-1 truncate text-sm text-slate-800">{title}</span>
                    <span className="w-24 shrink-0 text-center text-sm tabular-nums text-slate-800">
                      {translationCount(item.translations, item.sourceLangCode)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {(pagination.total ?? 0) > (pagination.limit ?? 10) && (
            <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3">
              <p className="m-0 text-[13px] text-slate-600">
                Showing <strong className="font-bold text-slate-800">
                  {pagination.total === 0 ? 0 : ((pagination.page ?? list.page) - 1) * (pagination.limit ?? 10) + 1}–{Math.min((pagination.page ?? list.page) * (pagination.limit ?? 10), pagination.total ?? 0)}
                </strong>{' '}of <strong className="font-bold text-slate-800">{pagination.total}</strong> content items
              </p>
              <div className="flex items-center justify-between gap-2">
                <button
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-lg text-slate-400 disabled:cursor-not-allowed disabled:opacity-50"
                  type="button"
                  aria-label="Previous page"
                  disabled={(pagination.page ?? list.page) <= 1}
                  onClick={() => list.setPage(Math.max(1, (pagination.page ?? list.page) - 1))}
                >
                  ‹
                </button>
                <span className="text-[12px] font-bold tabular-nums text-slate-800">
                  {pagination.page ?? list.page} / {pagination.totalPages ?? Math.ceil((pagination.total ?? 0) / (pagination.limit ?? 10))}
                </span>
                <button
                  className="inline-flex h-10 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-[12px] font-bold text-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  type="button"
                  aria-label="Next page"
                  disabled={(pagination.page ?? list.page) >= (pagination.totalPages ?? Math.ceil((pagination.total ?? 0) / (pagination.limit ?? 10)))}
                  onClick={() => list.setPage(Math.min(pagination.totalPages ?? 1, (pagination.page ?? list.page) + 1))}
                >
                  Next <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      <div className="hidden md:block">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="m-0 font-serif text-3xl font-medium text-ink">Content library</h1>
        </div>
      </header>
      {isScopedTranslator && (
        <section className="grid gap-3 rounded-xl border border-indigo-100 bg-white p-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-[11px] font-bold text-slate-700">
            Translate from
            <select
              className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs"
              value={effectiveSourceLanguageCode}
              onChange={event => setSourceLanguageCode(event.target.value)}
              disabled={!translatorSourceLanguages.length || formOpen}
            >
              {translatorSourceLanguages.map(language => (
                <option key={language.code} value={language.code}>
                  {language.name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-[11px] font-bold text-slate-700">
            Translate into
            <select
              className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs"
              value={effectiveTargetLanguageCode}
              onChange={event => setTargetLanguageCode(event.target.value)}
              disabled={!translatorTargetLanguages.length || formOpen}
            >
              {translatorTargetLanguages.map(code => {
                const language = languages.find(item => item.code === code);
                return (
                  <option key={code} value={code}>
                    {language?.name ?? 'Unknown language'}
                  </option>
                );
              })}
            </select>
          </label>
        </section>
      )}
      {isScopedTranslator &&
        !languageResource.loading &&
        activeTranslatorLanguages.length === 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            No active translation languages are assigned to your account. Ask a Super Admin to
            assign an active language.
          </div>
        )}
      {isScopedTranslator &&
        !languageResource.loading &&
        activeTranslatorLanguages.length > 0 &&
        !translatorTargetLanguages.length && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            The selected source language is also your only assigned target language. Choose another
            source language or ask a Super Admin to assign a different target language.
          </div>
        )}
      {(error || (list.error && visibleRecords.length > 0) || (!list.error && (categoryResource.error || languageResource.error))) && (
        <div
          className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
          role="alert"
        >
          <span>
            {formatErrorMessage(
              error ||
              (!list.error ? (categoryResource.error || languageResource.error) : list.error)
            )}
          </span>
          <button
            className="font-bold text-brand-700"
            type="button"
            onClick={() => {
              setError('');
              if (list.error) list.reload().catch(() => {});
              if (categoryResource.error) categoryResource.reload().catch(() => {});
              if (languageResource.error) languageResource.reload().catch(() => {});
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
            aria-label="Filter by original article status"
          >
            <option value="">All original articles</option>
            {['DRAFT', 'PUBLISHED'].map(status => (
              <option key={status} value={status}>
                {status.replaceAll('_', ' ')}
              </option>
            ))}
          </select>
          {!isScopedTranslator && (
            <select
              className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs"
              value={translationLanguageFilter}
              onChange={event => setTranslationLanguageFilter(event.target.value)}
              aria-label="Filter by original or translation language"
            >
              <option value="">All languages</option>
              {languages.map(language => (
                <option key={language.code} value={language.code}>
                  {language.name}
                </option>
              ))}
            </select>
          )}
        </div>
        <DataTable
          columns={columns}
          rows={visibleRecords}
          loading={list.loading}
          error={list.error}
          onRetry={() => list.reload().catch(() => {})}
          emptyTitle="No content found"
          emptyDescription={
            query || statusFilter || translationLanguageFilter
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
      </div>

      {formOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/40 p-4"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget) closeForm();
          }}
        >
          <section
            className="my-6 w-full min-w-0 max-w-2xl rounded-2xl bg-white p-6 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="content-form-title"
          >
            <h2
              id="content-form-title"
              className="mb-5 mt-0 font-serif text-2xl font-medium text-slate-700"
            >
              {formMode === 'translation'
                ? `${editing?.translations?.some(item => item.langCode === form.langCode) ? 'Edit' : 'Add'} ${(languages.find(l => l.code === form.langCode)?.name ?? 'selected language')} translation`
                : editing
                  ? 'Edit content'
                  : form.contentType === 'INTRODUCTION'
                    ? 'Create introductory content'
                    : 'Create article'}
            </h2>
            {formMode === 'content' &&
            contentCategories.length === 0 ? (
              <div className="rounded-lg border border-amber-100 bg-amber-50 p-4 text-xs text-amber-900">
                Create and activate a category before adding content.
              </div>
            ) : (
              <form className="grid min-w-0 gap-4" onSubmit={saveContent}>
                {formMode === 'content' ? (
                  <>
                    {!editing ? (
                      <label className="grid min-w-0 gap-1.5 text-[11px] font-bold text-slate-700">
                        Content placement
                        <select
                          className="min-h-10 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-xs"
                          value={form.contentType}
                          onChange={event => {
                            const contentType = event.target.value;
                            const nextCategories = categories.filter(
                              category =>
                                category.actionType === 'TOPIC' &&
                                (contentType === 'INTRODUCTION' || !category.subcategories?.length)
                            );
                            setForm({
                              ...form,
                              contentType,
                              categoryId: nextCategories.some(
                                category => category.id === form.categoryId
                              )
                                ? form.categoryId
                                : (nextCategories[0]?.id ?? ''),
                            });
                          }}
                        >
                          <option value="ARTICLE">Article for a leaf topic</option>
                          <option value="INTRODUCTION">
                            Introductory content for a topic level
                          </option>
                        </select>
                      </label>
                    ) : (
                      <p className="m-0 text-xs text-slate-500">
                        Type:{' '}
                        {form.contentType === 'INTRODUCTION' ? 'Introductory content' : 'Article'}
                      </p>
                    )}
                    <label className="grid min-w-0 gap-1.5 text-[11px] font-bold text-slate-700">
                      Category
                      <select
                        className="min-h-10 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-xs"
                        required
                        value={form.categoryId}
                        onChange={event =>
                          setForm({
                            ...form,
                            categoryId: event.target.value,
                          })
                        }
                      >
                        {contentCategories
                          .filter(
                            category => category.isActive || category.id === editing?.categoryId
                          )
                          .map(category => (
                            <option value={category.id} key={category.id}>
                              {category.parentCategoryId
                                ? `↳ ${category.parent?.slug ?? 'Topic'} / `
                                : ''}
                              {category.slug}
                            </option>
                          ))}
                      </select>
                    </label>
                  </>
                ) : (
                  <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                    <strong className="block text-slate-700">Source content</strong>
                    <span className="break-words">
                      {titleOf(editing, effectiveSourceLanguageCode)} ·{' '}
                      {editing.category?.slug ?? 'Unassigned'}
                    </span>
                    {editingSourceTranslation?.body && (
                      <span className="mt-2 block max-h-40 overflow-y-auto whitespace-pre-wrap rounded-md bg-white p-2 text-[11px] leading-relaxed text-slate-600">
                        {editingSourceTranslation.body}
                      </span>
                    )}
                    {editingSourceTranslation?.mediaUrl && (
                      <a
                        className="mt-2 inline-block text-[11px] font-semibold text-brand-700 hover:underline"
                        href={editingSourceTranslation.mediaUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open source media
                      </a>
                    )}
                  </div>
                )}
                <label className="grid min-w-0 gap-1.5 text-[11px] font-bold text-slate-700">
                  Language
                  {formMode === 'translation' ? (
                    <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-700">
                      {languages.find(language => language.code === form.langCode)?.name ??
                        'Unknown language'}

                    </span>
                  ) : (
                    <select
                      className="min-h-10 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-xs"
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
                      {languages
                        .filter(
                          language =>
                            language.isActive ||
                            editing?.translations.some(item => item.langCode === language.code)
                        )
                        .map(language => (
                          <option value={language.code} key={language.code}>
                            {language.name}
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
                    {busy
                      ? 'Saving…'
                      : formMode === 'translation'
                        ? isScopedTranslator
                          ? 'Submit translation'
                          : 'Save translation'
                        : editing
                          ? 'Save changes'
                          : 'Create draft'}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}
      {viewingContent && (
        <ContentTranslationsModal
          content={viewingContent}
          languages={languages}
          categories={categories}
          allowedLanguageCodes={
            isScopedTranslator
              ? [
                  viewingContent.sourceLangCode ?? viewingContent.translations?.[0]?.langCode,
                  ...activeTranslatorLanguages,
                ].filter(Boolean)
              : undefined
          }
          renderTranslationStatus={translation => {
            const status = translation.status;
            if (!roles.includes('SUPER_ADMIN')) return <StatusBadge status={status} />;
            const nextStatus = status === 'PUBLISHED' ? 'UNPUBLISHED' : 'PUBLISHED';
            return (
              <button
                className={`rounded-lg px-3 py-1.5 text-[10px] font-bold text-white hover:opacity-90 disabled:opacity-50 ${nextStatus === 'PUBLISHED' ? 'bg-emerald-700' : 'bg-amber-600'}`}
                type="button"
                disabled={busy}
                onClick={() => changeTranslationStatus(viewingContent.id, translation)}
              >
                {nextStatus === 'PUBLISHED' ? 'Publish' : 'Unpublish'}
              </button>
            );
          }}
          renderTranslationActions={translation => {
            if (isScopedTranslator) {
              if (
                translation.langCode !== effectiveTargetLanguageCode ||
                translation.status !== 'UNPUBLISHED'
              )
                return null;
              return (
                <div className="mt-3 flex flex-wrap gap-3 border-t border-slate-100 pt-3">
                  <button
                    className="text-[10px] font-bold text-indigo-700 hover:underline disabled:opacity-40"
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setViewingContent(null);
                      beginTranslation(viewingContent, translation.langCode, translation);
                    }}
                  >
                    Edit translation
                  </button>
                  <button
                    className="text-[10px] font-bold text-rose-700 hover:underline disabled:opacity-40"
                    type="button"
                    disabled={busy}
                    onClick={() => removeTranslation(viewingContent, translation)}
                  >
                    Delete unpublished translation
                  </button>
                </div>
              );
            }
            return null;
          }}
          renderTranslationVisibility={translation => {
            const isHidden = hasUntranslatedAncestor(
              viewingContent.categoryId,
              translation.langCode,
              categories,
              true
            );
            return isHidden ? (
              <p
                className="mb-0 mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900"
                role="status"
              >
                {HIDDEN_TRANSLATION_MESSAGE}
              </p>
            ) : null;
          }}
          missingTranslationAction={
            isScopedTranslator &&
            effectiveTargetLanguageCode &&
            !viewingContent.translations?.some(
              item => item.langCode === effectiveTargetLanguageCode
            ) ? (
              <div className="rounded-xl border border-dashed border-indigo-200 p-4">
                {translatorTranslationAction(viewingContent)}
              </div>
            ) : null
          }
          onClose={() => setViewingContent(null)}
        />
      )}
    </div>
  );
}
