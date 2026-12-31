import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import DataTable from '../components/common/DataTable.jsx';
import Pagination from '../components/common/Pagination.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import BackIcon from '../components/common/BackIcon.jsx';
import ContentTranslationsModal from '../components/common/ContentTranslationsModal.jsx';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useApiResource, usePaginatedResource } from '../hooks/useApiResource.js';
import { FormField, TextAreaField } from '../components/forms/FormField.jsx';
import { formatErrorMessage } from '../utils/formatError.js';
import { translatedEntries, translationCount } from '../utils/translationCounts.js';
import {
  hasUntranslatedAncestor,
  HIDDEN_TRANSLATION_MESSAGE,
} from '../utils/translationVisibility.js';

const emptyForm = {
  slug: '',
  name: '',
  heading: '',
  submissionConfirmation: '',
  langCode: 'en',
  isActive: true,
  showAppDownload: false,
  parentCategoryId: '',
  actionType: 'TOPIC',
  targetAgeGroups: [],
  targetGenders: [],
  targetReligions: [],
};
const emptyTranslation = { langCode: '', name: '', heading: '', submissionConfirmation: '' };

function optionLabel(option, langCode = 'en') {
  const translation =
    option.translations?.find(item => item.langCode === langCode) ??
    option.translations?.find(item => item.langCode === 'en') ??
    option.translations?.[0];
  return translation?.label ?? option.code;
}

function sameValues(left = [], right = []) {
  return left.length === right.length && left.every(value => right.includes(value));
}

function matchesAudience(category, values) {
  return (
    sameValues(category.targetAgeGroups ?? [], values.targetAgeGroups ?? []) &&
    sameValues(category.targetGenders ?? [], values.targetGenders ?? []) &&
    sameValues(category.targetReligions ?? [], values.targetReligions ?? [])
  );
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
  for (let parentId = category.parentCategoryId; parentId; parentId = parents.get(parentId))
    depth++;
  return depth;
}

function categoryTrail(category, categories) {
  if (!category) return [];
  const byId = new Map(categories.map(item => [item.id, item]));
  const trail = [];
  const seen = new Set();
  for (
    let current = category;
    current && !seen.has(current.id);
    current = byId.get(current.parentCategoryId)
  ) {
    trail.push(current);
    seen.add(current.id);
  }
  return trail.reverse();
}

function categoryLabel(category, langCode) {
  if (!category) return '';
  const preferredLang = langCode || category.sourceLangCode;
  return (
    (preferredLang ? category.translations?.find(item => item.langCode === preferredLang)?.name : null) ??
    (category.sourceLangCode ? category.translations?.find(item => item.langCode === category.sourceLangCode)?.name : null) ??
    category.translations?.[0]?.name ??
    category.slug
  );
}

function getCategorySortOrder(category, langCode) {
  const translation = category?.translations?.find(item => item.langCode === langCode);
  return translation?.sortOrder ?? category?.sortOrder ?? 0;
}

function categoryIdentifiers(categories, langCode) {
  const source = langCode
    ? categories.filter(c => c.translations?.some(t => t.langCode === langCode))
    : categories;
  const ordered = [...source].sort(
    (first, second) =>
      getCategorySortOrder(first, langCode) - getCategorySortOrder(second, langCode) ||
      (first.sortOrder ?? 0) - (second.sortOrder ?? 0) ||
      first.slug.localeCompare(second.slug) ||
      first.id.localeCompare(second.id)
  );
  const childrenByParent = new Map();
  for (const category of ordered) {
    if (!category.parentCategoryId) continue;
    const siblings = childrenByParent.get(category.parentCategoryId) ?? [];
    siblings.push(category);
    childrenByParent.set(category.parentCategoryId, siblings);
  }

  const identifiers = new Map();
  const rootCounters = new Map();
  const visited = new Set();
  const assignChildren = parent => {
    const parentIdStr = identifiers.get(parent.id) ?? '';
    const siblings = childrenByParent.get(parent.id) ?? [];
    siblings.forEach((child, index) => {
      if (visited.has(child.id)) return;
      visited.add(child.id);
      identifiers.set(child.id, `${parentIdStr}.${index + 1}`);
      assignChildren(child);
    });
  };

  for (const root of ordered.filter(category => !category.parentCategoryId)) {
    const gender = root.targetGenders?.length === 1 ? root.targetGenders[0] : null;
    const prefix = gender === 'female' ? 'F' : gender === 'male' ? 'M' : '';
    const group = prefix || 'generic';
    const number = (rootCounters.get(group) ?? 0) + 1;
    rootCounters.set(group, number);
    identifiers.set(root.id, `${prefix}${number}`);
    visited.add(root.id);
    assignChildren(root);
  }

  return identifiers;
}

function editFormValues(category, desiredLangCode) {
  const preferredLang = desiredLangCode || category.sourceLangCode || category.translations?.[0]?.langCode || '';
  const matchingTranslation =
    category.translations?.find(item => item.langCode === preferredLang) ??
    (desiredLangCode ? null : category.translations?.[0]);
  return {
    slug: category.slug,
    name: matchingTranslation?.name ?? '',
    heading: matchingTranslation?.heading ?? '',
    submissionConfirmation: matchingTranslation?.submissionConfirmation ?? '',
    langCode: preferredLang,
    isActive: category.isActive,
    showAppDownload: category.showAppDownload ?? false,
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
  const { roles, staff } = useAuth();
  const { showSuccess } = useToast();
  const isScopedTranslator = roles.includes('TRANSLATOR') && !roles.includes('SUPER_ADMIN');
  const canManageCategories = roles.includes('CONTENT_MANAGER') || roles.includes('SUPER_ADMIN');
  const translatorLanguages = staff?.translatorLanguages ?? [];
  const resource = useApiResource('/categories/admin', { initialValue: [] });
  const categories = Array.isArray(resource.data) ? resource.data : [];
  const selectedCategory = categoryId
    ? categories.find(category => category.id === categoryId)
    : null;
  const articleResource = usePaginatedResource(
    `/content?categoryId=${encodeURIComponent(categoryId ?? '')}&contentType=ARTICLE`,
    {
      initialPage: 1,
      limit: 20,
      enabled:
        Boolean(categoryId) &&
        (isScopedTranslator ||
          (canManageCategories &&
            (!selectedCategory?.subcategories?.length || (selectedCategory?.articleCount ?? 0) > 0))),
    }
  );
  const setArticlePage = articleResource.setPage;
  const languagesResource = useApiResource('/languages/admin', { initialValue: [] });
  const ageGroupsResource = useApiResource('/profile-options/age-groups/admin', {
    enabled: canManageCategories,
    initialValue: [],
  });
  const religionsResource = useApiResource('/profile-options/religions/admin', {
    enabled: canManageCategories,
    initialValue: [],
  });
  const [form, setForm] = useState(emptyForm);
  const [sexFilter, setSexFilter] = useState('male');
  const [editing, setEditing] = useState(null);
  const [translationTarget, setTranslationTarget] = useState(null);
  const [translation, setTranslation] = useState(emptyTranslation);
  const [translationMode, setTranslationMode] = useState('add');
  const [viewTranslationLanguageCode, setViewTranslationLanguageCode] = useState('');
  const [showCategoryTranslation, setShowCategoryTranslation] = useState(false);
  const [sourceLanguageCode, setSourceLanguageCode] = useState(() => {
    try {
      return localStorage.getItem('tenalink_category_browse_lang') || '';
    } catch (_) {
      return '';
    }
  });
  const [targetLanguageCode, setTargetLanguageCode] = useState('');
  const [articleTranslationTarget, setArticleTranslationTarget] = useState(null);
  const [articleTranslationForm, setArticleTranslationForm] = useState({
    title: '',
    body: '',
    mediaUrl: '',
  });
  const [articleEditingTarget, setArticleEditingTarget] = useState(null);
  const [viewingArticle, setViewingArticle] = useState(null);
  const [articleCreationOpen, setArticleCreationOpen] = useState(false);
  const [articleCreationForm, setArticleCreationForm] = useState({
    langCode: '',
    title: '',
    body: '',
    mediaUrl: '',
  });
  const [articleCreationError, setArticleCreationError] = useState('');
  const [lastCreateDefaults, setLastCreateDefaults] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [formScrollRequest, setFormScrollRequest] = useState(0);
  const [draggedCategoryId, setDraggedCategoryId] = useState(null);
  const [dragOverCategoryId, setDragOverCategoryId] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const formSectionRef = useRef(null);
  const articleCreationSectionRef = useRef(null);
  const handledRoute = useRef(categoryId ?? 'root');
  const openedAppDownloadRoute = useRef(null);
  const isAppDownloadPage = selectedCategory?.actionType === 'APP_DOWNLOAD';
  const isQuestionSubmissionPage = selectedCategory?.actionType === 'QUESTION_SUBMISSION';
  const languages = Array.isArray(languagesResource.data) ? languagesResource.data : [];
  const activeLanguages = languages.filter(language => language.isActive);
  const effectiveSourceLanguageCode = activeLanguages.some(
    language => language.code === sourceLanguageCode
  )
    ? sourceLanguageCode
    : (activeLanguages[0]?.code ?? '');
  const categoryIds = categoryIdentifiers(categories, effectiveSourceLanguageCode);

  const isSpecialActionPage = isAppDownloadPage || isQuestionSubmissionPage;
  const selectedTrail = categoryTrail(selectedCategory, categories);
  const visibleCategories = (
    categoryId
      ? categories.filter(category => category.parentCategoryId === categoryId)
      : categories
          .filter(category => !category.parentCategoryId)
          .filter(category => {
            if (sexFilter === 'all') return true;
            return !category.targetGenders?.length || category.targetGenders.includes(sexFilter);
          })
  )
    .filter(category => {
      if (!effectiveSourceLanguageCode) return true;
      return category.translations?.some(t => t.langCode === effectiveSourceLanguageCode);
    })
    .sort(
      (first, second) =>
        getCategorySortOrder(first, effectiveSourceLanguageCode) -
        getCategorySortOrder(second, effectiveSourceLanguageCode) ||
        (first.sortOrder ?? 0) - (second.sortOrder ?? 0) ||
        first.slug.localeCompare(second.slug) ||
        first.id.localeCompare(second.id)
    );
  const translatorTargetLanguages = activeLanguages.filter(
    language =>
      translatorLanguages.includes(language.code) && language.code !== effectiveSourceLanguageCode
  );
  const translatorSourceLanguages = activeLanguages.filter(
    language => !translatorLanguages.includes(language.code)
  );
  const effectiveTargetLanguageCode = translatorTargetLanguages.some(
    language => language.code === targetLanguageCode
  )
    ? targetLanguageCode
    : (translatorTargetLanguages[0]?.code ?? '');
  const localizedVisibleCategories = visibleCategories;
  const selectedSourceTranslation = selectedCategory?.translations.find(
    item => item.langCode === effectiveSourceLanguageCode
  );
  const translationSource = translationTarget?.translations.find(
    item => item.langCode === effectiveSourceLanguageCode
  );
  const targetSourceLangCode =
    translationTarget?.sourceLangCode ||
    translationTarget?.translations?.[0]?.langCode ||
    activeLanguages[0]?.code ||
    '';
  const targetSourceLangObj = languages.find(l => l.code === targetSourceLangCode);
  const targetSourceLangName = targetSourceLangObj?.name ?? 'Unknown language';
  const targetSourceTranslation =
    translationTarget?.translations?.find(t => t.langCode === targetSourceLangCode) ??
    translationTarget?.translations?.[0];
  const targetLangObj = languages.find(l => l.code === translation.langCode);
  const targetLangName = targetLangObj?.name ?? 'Unknown language';
  const translationAvailableLanguages = (
    isScopedTranslator ? translatorTargetLanguages : activeLanguages
  ).filter(language => language.code !== targetSourceLangCode);
  const selectedViewTranslation = selectedCategory?.translations.find(
    item => item.langCode === viewTranslationLanguageCode
  );
  const categoryTranslations = translatedEntries(
    selectedCategory?.translations,
    effectiveSourceLanguageCode
  );
  const selectedTranslationHidden = Boolean(
    selectedCategory &&
    selectedViewTranslation &&
    hasUntranslatedAncestor(selectedCategory.id, selectedViewTranslation.langCode, categories)
  );
  const categoryTranslationBlocked = Boolean(
    isScopedTranslator &&
    translationMode === 'add' &&
    translationTarget &&
    hasUntranslatedAncestor(translationTarget.id, translation.langCode, categories)
  );
  const articleTranslationBlocked = Boolean(
    isScopedTranslator &&
    articleTranslationTarget &&
    !articleTranslationTarget.translations.some(
      item => item.langCode === effectiveTargetLanguageCode
    ) &&
    hasUntranslatedAncestor(
      articleTranslationTarget.categoryId,
      effectiveTargetLanguageCode,
      categories,
      true
    )
  );
  const selectedCategoryLanguage =
    selectedCategory?.sourceLangCode ?? selectedCategory?.translations?.[0]?.langCode ?? '';
  const articleItems = (articleResource.data?.items ?? []).filter(
    item =>
      !isScopedTranslator ||
      item.translations?.some(
        translationItem => translationItem.langCode === effectiveSourceLanguageCode
      )
  );
  const managedArticleItems = (articleResource.data?.items ?? []).filter(
    item =>
      item.categoryId === selectedCategory?.id &&
      item.translations?.some(
        translationItem => translationItem.langCode === effectiveSourceLanguageCode
      )
  );
  const parentArticleLanguages = useMemo(() => {
    const parentCategory =
      categories.find(c => c.id === (articleEditingTarget?.categoryId || selectedCategory?.id)) ||
      selectedCategory;
    return activeLanguages.filter(
      language =>
        language.code !== effectiveSourceLanguageCode &&
        parentCategory?.translations?.some(t => t.langCode === language.code)
    );
  }, [activeLanguages, categories, articleEditingTarget, selectedCategory, effectiveSourceLanguageCode]);

  const ageGroups = (Array.isArray(ageGroupsResource.data) ? ageGroupsResource.data : []).filter(
    option => option.isActive
  );
  const religions = (Array.isArray(religionsResource.data) ? religionsResource.data : []).filter(
    option => option.isActive
  );
  const selectedParent = categories.find(category => category.id === form.parentCategoryId) ?? null;
  const hasQuestionSubmissionTopicChild = categories.some(
    category =>
      category.parentCategoryId === selectedCategory?.id &&
      category.actionType === 'TOPIC' &&
      category.isActive
  );
  const parentAgeGroups = selectedParent?.targetAgeGroups ?? [];
  const parentGenders = selectedParent?.targetGenders ?? [];
  const parentReligions = selectedParent?.targetReligions ?? [];
  const childHasOutOfParentTargets =
    Boolean(selectedParent) &&
    (!sameValues(form.targetAgeGroups, parentAgeGroups) ||
      (parentGenders.length > 0 &&
        (!form.targetGenders.length ||
          form.targetGenders.some(code => !parentGenders.includes(code)))) ||
      !sameValues(form.targetReligions, parentReligions));
  const ageGroupChoices = [
    ...ageGroups,
    ...form.targetAgeGroups
      .filter(code => !ageGroups.some(option => option.code === code))
      .map(code => ({
        code,
        isActive: false,
        translations: [{ langCode: 'en', label: `${code} (inactive)` }],
      })),
  ];
  const religionChoices = [
    ...religions,
    ...form.targetReligions
      .filter(code => !religions.some(option => option.code === code))
      .map(code => ({
        code,
        isActive: false,
        translations: [{ langCode: 'en', label: `${code} (inactive)` }],
      })),
  ];
  const formLanguages = editing
    ? [
        ...new Map(
          [
            ...activeLanguages,
            ...editing.translations.map(
              item =>
                languages.find(language => language.code === item.langCode) ?? {
                  code: item.langCode,
                  name: item.langCode,
                  isActive: false,
                }
            ),
          ].map(language => [language.code, language])
        ).values(),
      ]
    : activeLanguages;
  const matchingHeadingTopic =
    !form.parentCategoryId &&
    !editing &&
    categories.find(
      category =>
        category.actionType !== 'APP_DOWNLOAD' &&
        (category.parentCategoryId ?? '') === form.parentCategoryId &&
        matchesAudience(category, form) &&
        category.translations.some(item => item.langCode === form.langCode && item.heading?.trim())
    );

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
      slug: '',
      langCode:
        defaults.langCode ??
        effectiveSourceLanguageCode ??
        parent?.sourceLangCode ??
        parent?.translations?.[0]?.langCode ??
        activeLanguages[0]?.code ??
        '',
      parentCategoryId,
      targetAgeGroups: parent
        ? [...(parent.targetAgeGroups ?? [])]
        : constrainDefaults(defaults.targetAgeGroups, null),
      targetGenders: constrainDefaults(defaults.targetGenders, parent?.targetGenders),
      targetReligions: parent
        ? [...(parent.targetReligions ?? [])]
        : constrainDefaults(defaults.targetReligions, null),
      // A new topic owns its own heading; never inherit one from its parent or
      // a previously created sibling. Existing headings are loaded only by
      // editFormValues when editing that topic.
      heading: '',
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
      targetAgeGroups: [...(parent.targetAgeGroups ?? [])],
      targetGenders: constrain(values.targetGenders, parent.targetGenders),
      targetReligions: [...(parent.targetReligions ?? [])],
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
      const translationMatch = path.match(
        /translations\.\d+\.(name|heading|submissionConfirmation|langCode)$/
      );
      const field = translationMatch?.[1] ?? path.split('.').at(-1);
      if (
        [
          'slug',
          'name',
          'heading',
          'submissionConfirmation',
          'langCode',
          'parentCategoryId',
          'actionType',
          'isActive',
          'targetAgeGroups',
          'targetGenders',
          'targetReligions',
        ].includes(field)
      ) {
        mapped[field] = detail.message ?? apiError.message;
      }
    }
    setFieldErrors(mapped);
    setError(Object.keys(mapped).length ? '' : apiError.message);
  }

  function updateAudienceTarget(field, code) {
    if (
      form.parentCategoryId &&
      (field === 'targetAgeGroups' || field === 'targetReligions')
    ) {
      return;
    }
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
    setForm(nextForm);
  }

  function selectAllAudience(field) {
    const values =
      field === 'targetAgeGroups'
        ? form.parentCategoryId
          ? parentAgeGroups
          : ageGroupChoices.map(option => option.code)
        : field === 'targetReligions'
          ? form.parentCategoryId
            ? parentReligions
            : religionChoices.map(option => option.code)
          : parentGenders.length
            ? ['male', 'female'].filter(value => parentGenders.includes(value))
            : ['male', 'female'];
    setForm({ ...form, [field]: values });
  }

  async function saveCategory(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setFieldErrors({});
    let retainedDefaults = null;
    let categoryMutationApplied = false;
    try {
      if (editing) {
        const currentTranslation = editing.translations?.find(
          item => item.langCode === form.langCode
        );
        const isNewTranslation = !currentTranslation;
        const saveCurrentTranslation = () =>
          currentTranslation
            ? apiRequest(`/categories/${editing.id}/translations/${form.langCode}`, {
                method: 'PUT',
                body: {
                  name: form.name,
                  heading: form.actionType === 'TOPIC' ? form.heading || null : null,
                  submissionConfirmation:
                    form.actionType === 'QUESTION_SUBMISSION'
                      ? form.submissionConfirmation.trim() || null
                      : null,
                },
              })
            : apiRequest(`/categories/${editing.id}/translations`, {
                method: 'POST',
                body: {
                  langCode: form.langCode,
                  name: form.name,
                  heading: form.actionType === 'TOPIC' ? form.heading || null : null,
                  submissionConfirmation:
                    form.actionType === 'QUESTION_SUBMISSION'
                      ? form.submissionConfirmation.trim() || null
                      : null,
                },
              });
        let savedTranslation;
        const enablingQuestionSubmission =
          editing.actionType !== 'QUESTION_SUBMISSION' && form.actionType === 'QUESTION_SUBMISSION';
        if (enablingQuestionSubmission) savedTranslation = await saveCurrentTranslation();
        const categoryChanged =
          (form.slug && form.slug.trim() && form.slug.trim() !== editing.slug) ||
          editing.isActive !== form.isActive ||
          Boolean(editing.showAppDownload) !== form.showAppDownload ||
          editing.parentCategoryId !== (form.parentCategoryId || null) ||
          (editing.actionType ?? 'TOPIC') !== form.actionType ||
          !sameValues(editing.targetAgeGroups ?? [], form.targetAgeGroups) ||
          !sameValues(editing.targetGenders ?? [], form.targetGenders) ||
          !sameValues(editing.targetReligions ?? [], form.targetReligions);
        let updatedCategory = null;
        if (categoryChanged) {
          updatedCategory = await apiRequest(`/categories/${editing.id}`, {
            method: 'PUT',
            body: {
              slug: form.slug.trim() || editing.slug,
              isActive: form.isActive,
              showAppDownload: form.showAppDownload,
              parentCategoryId: form.parentCategoryId || null,
              actionType: form.actionType,
              targetAgeGroups: form.targetAgeGroups,
              targetGenders: form.targetGenders,
              targetReligions: form.targetReligions,
            },
          });
          categoryMutationApplied = true;
          resource.setData(current =>
            Array.isArray(current)
              ? current.map(category =>
                  category.id === editing.id ? { ...category, ...updatedCategory } : category
                )
              : current
          );
        }
        if (!savedTranslation) savedTranslation = await saveCurrentTranslation();
        resource.setData(current =>
          Array.isArray(current)
            ? current.map(category => {
                if (category.id !== editing.id) return category;
                const updated = { ...category, ...(updatedCategory ?? {}) };
                const translations = new Map(
                  (updated.translations ?? []).map(item => [item.langCode, item])
                );
                translations.set(savedTranslation.langCode, savedTranslation);
                return {
                  ...updated,
                  translations: [...translations.values()].sort((left, right) =>
                    left.langCode.localeCompare(right.langCode)
                  ),
                };
              })
            : current
        );
        await resource.reload();
        showSuccess(isNewTranslation ? 'Translation added' : 'Category updated');
      } else {
        retainedDefaults = {
          parentCategoryId: form.parentCategoryId || null,
          langCode: form.langCode,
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
            showAppDownload: form.showAppDownload,
            actionType: form.actionType,
            targetAgeGroups: form.targetAgeGroups,
            targetGenders: form.targetGenders,
            targetReligions: form.targetReligions,
            translations: [
              {
                langCode: form.langCode,
                name: form.name,
                heading: form.actionType === 'TOPIC' ? form.heading || null : null,
                submissionConfirmation:
                  form.actionType === 'QUESTION_SUBMISSION'
                    ? form.submissionConfirmation.trim() || null
                    : null,
              },
            ],
          },
        });
        showSuccess(form.parentCategoryId ? 'Subtopic created' : 'Category created');
      }
      if (editing) resetForm();
      else {
        setLastCreateDefaults(retainedDefaults);
        setEditing(null);
        setForm({ ...emptyForm, ...retainedDefaults, parentCategoryId: form.parentCategoryId });
        setFormOpen(false);
      }
      if (!editing) await resource.reload();
    } catch (saveError) {
      if (categoryMutationApplied) resource.reload().catch(() => {});
      mapApiErrors(saveError);
    } finally {
      setBusy(false);
    }
  }

  function startArticleCreation(desiredLangCode) {
    const parentCategory = selectedCategory;
    const parentLangs = activeLanguages.filter(
      language =>
        language.code !== effectiveSourceLanguageCode &&
        parentCategory?.translations?.some(t => t.langCode === language.code)
    );
    const existingArticle = (articleResource.data?.items ?? []).find(
      item => item.categoryId === selectedCategory?.id
    );
    setArticleEditingTarget(existingArticle ?? null);

    let targetLang = '';
    if (desiredLangCode && parentLangs.some(l => l.code === desiredLangCode)) {
      targetLang = desiredLangCode;
    } else if (
      effectiveSourceLanguageCode &&
      parentCategory?.translations?.some(t => t.langCode === effectiveSourceLanguageCode) &&
      !existingArticle?.translations?.some(t => t.langCode === effectiveSourceLanguageCode)
    ) {
      targetLang = effectiveSourceLanguageCode;
    } else {
      targetLang = '';
    }

    const existingTranslation = existingArticle?.translations?.find(
      item => item.langCode === targetLang
    );
    setArticleCreationForm({
      langCode: targetLang,
      title: existingTranslation?.title ?? '',
      body: existingTranslation?.body ?? '',
      mediaUrl: existingTranslation?.mediaUrl ?? '',
    });
    setArticleCreationError('');
    setArticleCreationOpen(true);
    if (articleCreationSectionRef.current) {
      articleCreationSectionRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }

  async function saveArticleCreation(event) {
    event.preventDefault();
    if (!selectedCategory) return;
    setBusy(true);
    setArticleCreationError('');
    try {
      const translationBody = {
        langCode: articleCreationForm.langCode,
        title: articleCreationForm.title,
        body: articleCreationForm.body,
        mediaUrl: articleCreationForm.mediaUrl || null,
      };
      if (articleEditingTarget) {
        const existingTranslation = articleEditingTarget.translations?.find(
          item => item.langCode === articleCreationForm.langCode
        );
        await apiRequest(
          existingTranslation
            ? `/translations/content/${articleEditingTarget.id}/${articleCreationForm.langCode}`
            : `/translations/content/${articleEditingTarget.id}`,
          {
            method: existingTranslation ? 'PUT' : 'POST',
            body: existingTranslation
              ? {
                  title: translationBody.title,
                  body: translationBody.body,
                  mediaUrl: translationBody.mediaUrl,
                }
              : translationBody,
          }
        );
        await articleResource.reload();
        showSuccess(existingTranslation ? 'Article updated' : 'Translation added');
      } else {
        await apiRequest('/content', {
          method: 'POST',
          body: {
            categoryId: selectedCategory.id,
            contentType: 'ARTICLE',
            translations: [translationBody],
          },
        });
        await articleResource.reload();
        resource.setData(current =>
          Array.isArray(current)
            ? current.map(category =>
                category.id === selectedCategory.id
                  ? { ...category, articleCount: (category.articleCount ?? 0) + 1 }
                  : category
              )
            : current
        );
        showSuccess('Article created');
      }
      setArticleCreationOpen(false);
      setArticleEditingTarget(null);
    } catch (createError) {
      setArticleCreationError(createError.message);
    } finally {
      setBusy(false);
    }
  }

  function cancelArticleCreation() {
    setArticleCreationOpen(false);
    setArticleEditingTarget(null);
    setArticleCreationError('');
  }

  function startArticleEdit(item, desiredLangCode) {
    const parentCategory =
      categories.find(c => c.id === item.categoryId) || selectedCategory;
    const parentLangs = activeLanguages.filter(language =>
      parentCategory?.translations?.some(t => t.langCode === language.code)
    );
    const preferredLanguage =
      desiredLangCode ||
      (parentLangs.some(l => l.code === effectiveSourceLanguageCode)
        ? effectiveSourceLanguageCode
        : parentLangs[0]?.code ?? '');

    const initialTranslation =
      item.translations?.find(entry => entry.langCode === preferredLanguage) ??
      item.translations?.[0];
    setArticleEditingTarget(item);
    setArticleCreationForm({
      langCode: initialTranslation?.langCode ?? preferredLanguage,
      title: initialTranslation?.title ?? '',
      body: initialTranslation?.body ?? '',
      mediaUrl: initialTranslation?.mediaUrl ?? '',
    });
    setArticleCreationError('');
    setArticleCreationOpen(true);
    if (articleCreationSectionRef.current) {
      articleCreationSectionRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }

  async function deleteLeafArticle(item) {
    const browseLang = effectiveSourceLanguageCode;
    const browseLangName = languages.find(l => l.code === browseLang)?.name || browseLang;
    const itemTranslation = item.translations?.find(entry => entry.langCode === browseLang);
    const title = itemTranslation?.title ?? item.translations?.[0]?.title ?? 'Untitled article';
    const otherTranslations = item.translations?.filter(t => t.langCode !== browseLang) ?? [];

    if (itemTranslation && otherTranslations.length > 0) {
      if (
        !window.confirm(
          `Delete "${title}"? This will remove it from ${browseLangName} while keeping it in other languages.`
        )
      )
        return;
      setBusy(true);
      setError('');
      try {
        await apiRequest(`/translations/content/${item.id}/${browseLang}`, { method: 'DELETE' });
        await articleResource.reload();
        showSuccess(`Article removed from ${browseLangName}`);
      } catch (deleteError) {
        setError(deleteError.message);
      } finally {
        setBusy(false);
      }
    } else {
      if (!window.confirm(`Delete article “${title}”?`)) return;
      setBusy(true);
      setError('');
      try {
        await apiRequest(`/content/${item.id}`, { method: 'DELETE' });
        resource.setData(current =>
          Array.isArray(current)
            ? current.map(category =>
                category.id === selectedCategory?.id
                  ? { ...category, articleCount: Math.max(0, (category.articleCount ?? 0) - 1) }
                  : category
              )
            : current
        );
        const remainingTotal = Math.max(0, articleResource.total - 1);
        const remainingPages = Math.ceil(remainingTotal / articleResource.limit);
        if (remainingPages > 0 && articleResource.page > remainingPages) {
          setArticlePage(remainingPages);
        } else if (remainingTotal > 0) {
          await articleResource.reload();
        }
        setArticleCreationOpen(false);
        setArticleEditingTarget(null);
        showSuccess('Article deleted');
      } catch (deleteError) {
        setError(deleteError.message);
      } finally {
        setBusy(false);
      }
    }
  }

  async function updateLeafArticleStatus(item, status) {
    if (!roles.includes('SUPER_ADMIN')) return;
    const allowed =
      (status === 'PUBLISHED' && ['DRAFT', 'UNPUBLISHED'].includes(item.status)) ||
      (status === 'UNPUBLISHED' && item.status === 'PUBLISHED');
    if (!allowed) return;
    setBusy(true);
    setError('');
    try {
      const updated = await apiRequest(`/content/${item.id}/status`, {
        method: 'PUT',
        body: { status },
      });
      articleResource.setData(current =>
        current
          ? {
              ...current,
              items: current.items.map(entry => (entry.id === updated.id ? updated : entry)),
            }
          : current
      );
      setViewingArticle(current =>
        current?.id === updated.id ? { ...current, ...updated } : current
      );
      setError('');
      await articleResource.reload();
      showSuccess(status === 'PUBLISHED' ? 'Article published' : 'Article unpublished');
    } catch (statusError) {
      setError(statusError.message);
    } finally {
      setBusy(false);
    }
  }

  async function changeLeafArticleTranslationStatus(contentId, translation) {
    if (!roles.includes('SUPER_ADMIN')) return;
    const transition = translation.status === 'PUBLISHED' ? 'UNPUBLISHED' : 'PUBLISHED';
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/translations/content/${contentId}/${translation.langCode}/status`, {
        method: 'PUT',
        body: { status: transition },
      });
      setViewingArticle(current =>
        current?.id === contentId
          ? {
              ...current,
              translations: current.translations.map(item =>
                item.langCode === translation.langCode ? { ...item, status: transition } : item
              ),
            }
          : current
      );
      await articleResource.reload();
      showSuccess(
        transition === 'PUBLISHED' ? 'Translation published' : 'Translation unpublished'
      );
    } catch (statusError) {
      setError(statusError.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteLeafArticleTranslation(item, translation) {
    const langName =
      languages.find(l => l.code === translation.langCode)?.name || 'selected language';
    const title = translation.title || 'Untitled article';
    if (
      !window.confirm(
        `Delete "${title}"? This will remove it from ${langName} while keeping it in other languages.`
      )
    )
      return;
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/translations/content/${item.id}/${translation.langCode}`, {
        method: 'DELETE',
      });
      setViewingArticle(current =>
        current?.id === item.id
          ? {
              ...current,
              translations: current.translations.filter(t => t.langCode !== translation.langCode),
            }
          : current
      );
      await articleResource.reload();
      showSuccess(`Article removed from ${langName}`);
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setBusy(false);
    }
  }

  function startEdit(category) {
    setEditing(category);
    setForm(constrainTargetsToParent(editFormValues(category, effectiveSourceLanguageCode), category.parentCategoryId ?? ''));
    setError('');
    setFieldErrors({});
    setFormOpen(true);
    setFormScrollRequest(value => value + 1);
  }

  useEffect(() => {
    setArticlePage(1);
  }, [categoryId, setArticlePage]);

  useEffect(() => {
    const routeKey = categoryId ?? 'root';
    if (handledRoute.current !== routeKey) {
      handledRoute.current = routeKey;
      openedAppDownloadRoute.current = null;
      setEditing(null);
      setForm(emptyForm);
      setFormOpen(false);
      setArticleCreationOpen(false);
      setArticleEditingTarget(null);
      setViewingArticle(null);
      setArticleCreationError('');
      setTranslationTarget(null);
      setError('');
      setFieldErrors({});
    }

    if (!categoryId || !selectedCategory) return;
    const selectedRouteKey = `${categoryId}:${selectedCategory.actionType}`;
    if (openedAppDownloadRoute.current === selectedRouteKey) return;
    openedAppDownloadRoute.current = selectedRouteKey;
    if (selectedCategory.actionType !== 'TOPIC' && canManageCategories) {
      setEditing(selectedCategory);
      setForm(
        constrainTargetsToParent(editFormValues(selectedCategory), selectedCategory.parentCategoryId ?? '')
      );
      setFormOpen(true);
    }
  }, [categoryId, selectedCategory, canManageCategories]);

  async function toggleActive(category) {
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/categories/${category.id}`, {
        method: 'PUT',
        body: { isActive: !category.isActive },
      });
      await resource.reload();
      showSuccess(category.isActive ? 'Category deactivated' : 'Category activated');
    } catch (changeError) {
      setError(changeError.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleCategoryAppDownload(category, showAppDownload) {
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/categories/${category.id}`, {
        method: 'PUT',
        body: { showAppDownload },
      });
      await resource.reload();
      showSuccess(showAppDownload ? 'App button enabled' : 'App button disabled');
    } catch (changeError) {
      setError(changeError.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleCategoryQuestionSubmission(category, showQuestionSubmission) {
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/categories/${category.id}`, {
        method: 'PUT',
        body: { showQuestionSubmission },
      });
      await resource.reload();
      showSuccess(showQuestionSubmission ? 'Question option enabled' : 'Question option disabled');
    } catch (changeError) {
      setError(changeError.message);
    } finally {
      setBusy(false);
    }
  }

  async function reorderCategoryAtTarget(category, targetCategory) {
    if (
      (category.parentCategoryId ?? null) !== (targetCategory.parentCategoryId ?? null) ||
      busy
    ) return;
    const parentCategoryId = category.parentCategoryId ?? null;
    const siblings = visibleCategories;
    const categoryIndex = siblings.findIndex(item => item.id === category.id);
    const targetIndex = siblings.findIndex(item => item.id === targetCategory.id);
    if (categoryIndex < 0 || targetIndex < 0 || categoryIndex === targetIndex) return;
    const nextSiblings = [...siblings];
    const [moved] = nextSiblings.splice(categoryIndex, 1);
    nextSiblings.splice(targetIndex, 0, moved);

    setBusy(true);
    setError('');
    try {
      await apiRequest('/categories/reorder', {
        method: 'PUT',
        body: {
          parentCategoryId,
          categoryIds: nextSiblings.map(item => item.id),
          langCode: effectiveSourceLanguageCode,
        },
      });
      await resource.reload();
      showSuccess('Category order updated');
    } catch (orderError) {
      setError(orderError.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteCategory(category) {
    const browseLang = effectiveSourceLanguageCode;
    const browseLangName = languages.find(l => l.code === browseLang)?.name || browseLang;
    const hasTranslationInBrowseLang = category.translations?.some(
      t => t.langCode === browseLang
    );
    const otherTranslations = category.translations?.filter(
      t => t.langCode !== browseLang
    ) ?? [];
    const hasOtherTranslations = otherTranslations.length > 0;

    // Check if there are child topics in this browsing language
    const childrenInThisLang = categories.filter(
      c => c.parentCategoryId === category.id && c.translations?.some(t => t.langCode === browseLang)
    );
    if (childrenInThisLang.length > 0) {
      setError(
        `Topics with subtopics in ${browseLangName} cannot be deleted. Delete their ${browseLangName} subtopics first.`
      );
      return;
    }

    if (hasTranslationInBrowseLang && hasOtherTranslations) {
      if (
        !window.confirm(
          `Delete "${categoryLabel(category, browseLang)}"? This will remove it from ${browseLangName} while keeping it in other languages.`
        )
      ) {
        return;
      }
      setBusy(true);
      setError('');
      try {
        await apiRequest(`/categories/${category.id}/translations/${browseLang}`, {
          method: 'DELETE',
        });
        await resource.reload();
        showSuccess(`Removed from ${browseLangName}`);
        if (category.id === categoryId) {
          navigate(
            category.parentCategoryId
              ? `/categories/${category.parentCategoryId}`
              : '/categories'
          );
        }
      } catch (deleteError) {
        setError(deleteError.message);
      } finally {
        setBusy(false);
      }
      return;
    }

    const hasChildren = categories.some(c => c.parentCategoryId === category.id);
    if (hasChildren) {
      setError('Topics with subtopics cannot be deleted. Delete their subtopics first.');
      return;
    }

    if (
      !window.confirm(
        `Delete "${categoryLabel(category, browseLang)}"? Categories containing content must be deactivated instead.`
      )
    ) {
      return;
    }

    setBusy(true);
    setError('');
    try {
      await apiRequest(`/categories/${category.id}`, { method: 'DELETE' });
      await resource.reload();
      showSuccess('Category deleted');
      if (category.id === categoryId) {
        navigate(
          category.parentCategoryId
            ? `/categories/${category.parentCategoryId}`
            : '/categories'
        );
      }
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveTranslation(event) {
    event.preventDefault();
    if (categoryTranslationBlocked) {
      setError(HIDDEN_TRANSLATION_MESSAGE);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await apiRequest(
        translationMode === 'edit'
          ? `/categories/${translationTarget.id}/translations/${translation.langCode}`
          : `/categories/${translationTarget.id}/translations`,
        {
          method: translationMode === 'edit' ? 'PUT' : 'POST',
          body: {
            name: translation.name,
            heading: translation.heading || null,
            submissionConfirmation:
              translationTarget.actionType === 'QUESTION_SUBMISSION'
                ? translation.submissionConfirmation.trim() || null
                : null,
            ...(translationMode === 'add' ? { langCode: translation.langCode } : {}),
          },
        }
      );
      setTranslationTarget(null);
      setTranslation(emptyTranslation);
      setFieldErrors({});
      showSuccess(translationMode === 'edit' ? 'Translation updated' : 'Translation added');
      await resource.reload();
    } catch (saveError) {
      mapApiErrors(saveError);
    } finally {
      setBusy(false);
    }
  }

  function startTranslationForTarget(category) {
    const existing = category.translations.find(
      item => item.langCode === effectiveTargetLanguageCode
    );
    setTranslationMode(existing ? 'edit' : 'add');
    setTranslationTarget(category);
    setFormOpen(false);
    setTranslation({
      langCode: effectiveTargetLanguageCode,
      name: existing?.name ?? '',
      heading: existing?.heading ?? '',
      submissionConfirmation: existing?.submissionConfirmation ?? '',
    });
    setError('');
    setFieldErrors({});
  }

  function startAddingTranslation(category) {
    if (isScopedTranslator) {
      startTranslationForTarget(category);
      return;
    }
    const sourceLang =
      category.sourceLangCode ||
      category.translations?.[0]?.langCode ||
      activeLanguages[0]?.code ||
      '';
    const availableTargets = activeLanguages.filter(item => item.code !== sourceLang);
    const language =
      availableTargets.find(
        item => !category.translations.some(translationItem => translationItem.langCode === item.code)
      ) ??
      availableTargets[0];
    setTranslationMode(
      language && category.translations.some(item => item.langCode === language.code)
        ? 'edit'
        : 'add'
    );
    setTranslationTarget(category);
    setFormOpen(false);
    setTranslation({
      ...emptyTranslation,
      langCode: language?.code ?? '',
      submissionConfirmation: '',
    });
    setError('');
    setFieldErrors({});
  }

  function openCategoryTranslation(category) {
    const sourceLang =
      category.sourceLangCode ||
      category.translations?.[0]?.langCode ||
      activeLanguages[0]?.code ||
      '';
    const availableTargets = (
      isScopedTranslator ? translatorTargetLanguages : activeLanguages
    ).filter(lang => lang.code !== sourceLang);
    const targetLang =
      availableTargets.find(
        lang => !category.translations.some(t => t.langCode === lang.code)
      ) ??
      availableTargets[0];
    const initialLangCode = targetLang?.code ?? '';
    const existing = initialLangCode
      ? category.translations.find(item => item.langCode === initialLangCode)
      : null;

    setTranslationMode(existing ? 'edit' : 'add');
    setTranslationTarget(category);
    setFormOpen(false);
    setTranslation({
      langCode: initialLangCode,
      name: existing?.name ?? '',
      heading: existing?.heading ?? '',
      submissionConfirmation: existing?.submissionConfirmation ?? '',
    });
    setError('');
    setFieldErrors({});
  }

  function startArticleTranslation(item) {
    const target = item.translations.find(entry => entry.langCode === effectiveTargetLanguageCode);
    setArticleTranslationTarget(item);
    setArticleTranslationForm({
      title: target?.title ?? '',
      body: target?.body ?? '',
      mediaUrl: target?.mediaUrl ?? '',
    });
    setError('');
  }

  async function saveArticleTranslation(event) {
    event.preventDefault();
    if (!articleTranslationTarget || !effectiveTargetLanguageCode) return;
    if (articleTranslationBlocked) {
      setError(HIDDEN_TRANSLATION_MESSAGE);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const existing = articleTranslationTarget.translations.find(
        entry => entry.langCode === effectiveTargetLanguageCode
      );
      const body = { ...articleTranslationForm, mediaUrl: articleTranslationForm.mediaUrl || null };
      await apiRequest(
        existing
          ? `/translations/content/${articleTranslationTarget.id}/${effectiveTargetLanguageCode}`
          : `/translations/content/${articleTranslationTarget.id}`,
        {
          method: existing ? 'PUT' : 'POST',
          body: existing ? body : { ...body, langCode: effectiveTargetLanguageCode },
        }
      );
      setArticleTranslationTarget(null);
      showSuccess(existing ? 'Translation updated' : 'Translation submitted');
      await articleResource.reload();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteUnpublishedArticleTranslation(item, translationItem) {
    if (
      translationItem.status !== 'UNPUBLISHED' ||
      translationItem.langCode !== effectiveTargetLanguageCode ||
      !window.confirm(
        `Delete this unpublished translation?`
      )
    )
      return;
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/translations/content/${item.id}/${translationItem.langCode}`, {
        method: 'DELETE',
      });
      await articleResource.reload();
      showSuccess('Translation deleted');
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setBusy(false);
    }
  }

  function startSubtopic(topic) {
    setError('');
    setFieldErrors({});
    setFormOpen(true);
    setFormScrollRequest(value => value + 1);

    const siblings = categories
      .filter(c => c.parentCategoryId === topic.id)
      .sort(
        (a, b) =>
          (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
          a.slug.localeCompare(b.slug) ||
          a.id.localeCompare(b.id)
      );

    const unfilledSlot = siblings.find(
      child => !child.translations?.some(t => t.langCode === effectiveSourceLanguageCode)
    );

    if (unfilledSlot) {
      setEditing(unfilledSlot);
      setForm({
        ...editFormValues(unfilledSlot, effectiveSourceLanguageCode),
        slug: '',
      });
    } else {
      setEditing(null);
      setForm(
        createFormValues(topic.id, {
          langCode: effectiveSourceLanguageCode,
          targetAgeGroups: topic.targetAgeGroups ?? [],
          targetGenders: topic.targetGenders ?? [],
          targetReligions: topic.targetReligions ?? [],
        })
      );
    }
  }

  function startRootTopic() {
    setError('');
    setFieldErrors({});
    setFormOpen(true);
    setFormScrollRequest(value => value + 1);

    const rootSiblings = categories
      .filter(
        c =>
          !c.parentCategoryId &&
          (sexFilter === 'all' || !c.targetGenders?.length || c.targetGenders.includes(sexFilter))
      )
      .sort(
        (a, b) =>
          (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
          a.slug.localeCompare(b.slug) ||
          a.id.localeCompare(b.id)
      );

    const unfilledRoot = rootSiblings.find(
      root => !root.translations?.some(t => t.langCode === effectiveSourceLanguageCode)
    );

    if (unfilledRoot) {
      setEditing(unfilledRoot);
      setForm({
        ...editFormValues(unfilledRoot, effectiveSourceLanguageCode),
        slug: '',
      });
    } else {
      setEditing(null);
      setForm(
        createFormValues('', {
          langCode: effectiveSourceLanguageCode,
          targetGenders: sexFilter !== 'all' ? [sexFilter] : [],
        })
      );
    }
  }

  useEffect(() => {
    if (!formOpen) return undefined;
    const frame = window.requestAnimationFrame(() => {
      formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [formOpen, formScrollRequest]);

  useEffect(() => {
    if (!articleCreationOpen) return undefined;
    const frame = window.requestAnimationFrame(() => {
      articleCreationSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [articleCreationOpen]);

  const columns = [
    {
      key: 'slug',
      label: 'Topic / subtopic',
      render: category => {
        return (
          <Link
            className="-mx-3 -my-3 block px-3 py-3 text-black"
            style={{ paddingLeft: 0 }}
            to={`/categories/${category.id}`}
          >
            <span className="flex items-center flex-wrap gap-1.5 text-xs font-normal">
              {canManageCategories && (
                <span className="shrink-0 font-semibold text-slate-500">
                  {categoryIds.get(category.id)}
                </span>
              )}
              <span className="hover:underline">
                {categoryLabel(category, effectiveSourceLanguageCode)}
              </span>
            </span>
            {category.actionType !== 'TOPIC' && (
              <span
                className={`category-action-badge mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${category.actionType === 'APP_DOWNLOAD' ? 'bg-sky-50 text-sky-700' : 'bg-violet-50 text-violet-700'}`}
              >
                {category.actionType === 'APP_DOWNLOAD'
                  ? 'App download action'
                  : 'Question/idea action'}
              </span>
            )}
          </Link>
        );
      },
    },
    {
      key: 'translations',
      label: 'Translations',
      render: category => (
        <span className="text-xs text-slate-600">
          {translationCount(category.translations, effectiveSourceLanguageCode)}
        </span>
      ),
    },
    ...(canManageCategories
      ? [
          {
            key: 'order',
            label: 'Order',
            align: 'right',
            render: (category, drag) => (
              <span
                className={`inline-flex touch-none h-7 w-7 items-center justify-center rounded border border-black bg-black text-white ${drag.dragEnabled && !busy ? 'cursor-grab active:cursor-grabbing hover:bg-slate-800' : 'cursor-not-allowed opacity-40'}`}
                draggable={drag.dragEnabled && !busy}
                title="Drag to reorder"
                aria-label={`Drag ${categoryLabel(category)} to reorder`}
                onDragStart={drag.onDragStart}
                onDragEnd={drag.onDragEnd}
                onPointerDown={drag.onTouchDragStart}
              >
                <img className="h-4 w-4 invert" src="/drag-vertical-svgrepo-com.svg" alt="" aria-hidden="true" />
              </span>
            ),
          },
        ]
      : []),
    {
      key: 'actions',
      label: 'Action',
      align: 'right',
      render: category =>
        canManageCategories ? (
          <button
            className={`rounded-lg border px-2.5 py-1.5 text-[10px] font-bold disabled:cursor-wait disabled:opacity-50 ${category.isActive ? 'border-rose-200 text-rose-700 hover:bg-rose-50' : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'}`}
            type="button"
            disabled={busy}
            aria-label={`${category.isActive ? 'Deactivate' : 'Activate'} ${categoryLabel(category)}`}
            onClick={() => toggleActive(category)}
          >
            {category.isActive ? 'Deactivate' : 'Activate'}
          </button>
        ) : (
          <StatusBadge status={category.isActive ? 'ACTIVE' : 'INACTIVE'} />
        ),
    },
  ];

  const articleColumns = [
    {
      key: 'article',
      label: 'Article in source language',
      render: item => {
        const source = item.translations.find(
          entry => entry.langCode === effectiveSourceLanguageCode
        );
        const target = item.translations.find(
          entry => entry.langCode === effectiveTargetLanguageCode
        );
        return (
          <>
            <strong className="block text-xs font-semibold text-slate-700">
              {source?.title ?? 'Untitled article'}
            </strong>
            <span className="text-[10px] text-slate-400">
              {(languages.find(l => l.code === effectiveTargetLanguageCode)?.name ?? effectiveTargetLanguageCode)} · {target?.status ?? 'Not started'}
            </span>
          </>
        );
      },
    },
    {
      key: 'targetStatus',
      label: 'Translation status',
      render: item => {
        const target = item.translations.find(
          entry => entry.langCode === effectiveTargetLanguageCode
        );
        return target ? (
          <StatusBadge status={target.status} />
        ) : (
          <span className="text-xs text-slate-400">Not started</span>
        );
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: item => {
        const target = item.translations.find(
          entry => entry.langCode === effectiveTargetLanguageCode
        );
        return !effectiveTargetLanguageCode ? null : !target || target.status === 'UNPUBLISHED' ? (
          <div className="flex flex-wrap justify-end gap-2">
            <button
              className="text-[10px] font-bold text-indigo-700 hover:underline disabled:opacity-40"
              type="button"
              disabled={busy}
              onClick={() => startArticleTranslation(item)}
            >
              {target
                ? 'Edit translation'
                : `Add ${languages.find(l => l.code === effectiveTargetLanguageCode)?.name ?? effectiveTargetLanguageCode} translation`}
            </button>
            {target && (
              <button
                className="text-[10px] font-bold text-rose-700 hover:underline disabled:opacity-40"
                type="button"
                disabled={busy}
                onClick={() => deleteUnpublishedArticleTranslation(item, target)}
              >
                Delete unpublished translation
              </button>
            )}
          </div>
        ) : null;
      },
    },
  ];

  const managedArticleColumns = [
    {
      key: 'article',
      label: 'Article',
      render: item => {
        const itemTranslation =
          item.translations?.find(entry => entry.langCode === effectiveSourceLanguageCode) ??
          item.translations?.[0];
        return (
          <>
            <strong className="block text-xs font-semibold text-slate-700">
              {itemTranslation?.title ?? 'Untitled article'}
            </strong>
            <span className="text-[10px] text-slate-400">
              {translationCount(item.translations, effectiveSourceLanguageCode)} translation
              {translationCount(item.translations, effectiveSourceLanguageCode) === 1 ? '' : 's'}
            </span>
          </>
        );
      },
    },
    {
      key: 'status',
      label: 'Status',
      render: item => {
        const itemTranslation =
          item.translations?.find(entry => entry.langCode === effectiveSourceLanguageCode) ??
          item.translations?.[0];
        return <StatusBadge status={itemTranslation?.status ?? item.status} />;
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: item => (
        <div className="flex justify-end gap-3">
          <button
            className="text-[10px] font-bold text-brand-700 hover:underline disabled:opacity-40"
            type="button"
            disabled={busy}
            onClick={() => startArticleEdit(item)}
          >
            Edit
          </button>
          <button
            className="text-[10px] font-bold text-rose-700 hover:underline disabled:opacity-40"
            type="button"
            disabled={busy}
            onClick={() => deleteLeafArticle(item)}
          >
            Delete
          </button>
          {roles.includes('SUPER_ADMIN') && (
            <button
              className="text-[10px] font-bold text-indigo-700 hover:underline disabled:opacity-40"
              type="button"
              disabled={busy}
              onClick={() => {
                setError('');
                setViewingArticle(item);
              }}
            >
              more
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {!selectedCategory && !formOpen && (
        <div className="-mx-4 -my-6 flex flex-col gap-6 px-4 py-4 md:hidden">
          <div className="flex items-center justify-between gap-3">
            <h1 className="m-0 font-serif text-[28px] font-bold leading-[34px] tracking-[-0.25px] text-slate-800">
              Categories
            </h1>
            {canManageCategories && (
              <button
                className="inline-flex shrink-0 items-center justify-center rounded-lg bg-brand-600 px-3 py-2 text-xs font-bold text-white hover:bg-brand-700"
                type="button"
                onClick={startRootTopic}
              >
                Add root topic
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <label className="grid min-w-[140px] flex-1 gap-1 text-[12px] font-bold text-slate-600" htmlFor="mobile-browse-language">
              Browse Language
              <select
                id="mobile-browse-language"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] font-normal text-slate-800 outline-none focus:border-brand-600 focus:ring-1 focus:ring-brand-600"
                value={effectiveSourceLanguageCode}
                onChange={event => {
                  const newLang = event.target.value;
                  setSourceLanguageCode(newLang);
                  try { localStorage.setItem('tenalink_category_browse_lang', newLang); } catch (_) {}
                }}
              >
                {activeLanguages.map(language => <option key={language.code} value={language.code}>{language.name}</option>)}
              </select>
            </label>
            <div className="grid gap-1">
              <span className="text-[12px] font-bold text-slate-600">Filter by Sex</span>
              <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1" role="group" aria-label="Filter by sex">
                {[['all', 'All'], ['female', 'Female'], ['male', 'Male']].map(([value, label]) => (
                  <button
                    key={value}
                    className={`rounded-md px-2 py-1.5 text-[11px] font-bold ${sexFilter === value ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                    type="button"
                    aria-pressed={sexFilter === value}
                    onClick={() => setSexFilter(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm" aria-label="Root topics list">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <span className="text-[12px] font-bold uppercase tracking-[0.6px] text-slate-400">Topic / Subtopic</span>
              <span className="text-[12px] tabular-nums text-slate-400">{localizedVisibleCategories.length} items</span>
            </div>
            {resource.loading && localizedVisibleCategories.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-slate-400" role="status">Loading topics…</div>
            ) : resource.error && localizedVisibleCategories.length === 0 ? (
              <div className="p-4" role="alert">
                <p className="m-0 text-xs text-rose-800">{formatErrorMessage(resource.error)}</p>
                <button className="mt-2 text-xs font-bold text-brand-700" type="button" onClick={() => resource.reload().catch(() => {})}>Try again</button>
              </div>
            ) : localizedVisibleCategories.length === 0 ? (
              <p className="m-0 px-4 py-8 text-center text-sm text-slate-600">No root topics yet</p>
            ) : (
              <div className="divide-y divide-slate-200">
                {localizedVisibleCategories.map(category => (
                  <div className="flex flex-col gap-3 p-4" key={category.id}>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        {canManageCategories && (
                          <span className="rounded bg-slate-100 px-2 py-1 font-mono text-[12px] text-slate-800">
                            {categoryIds.get(category.id)}
                          </span>
                        )}
                        <span className="text-[13px] tabular-nums text-slate-600">
                          {translationCount(category.translations, effectiveSourceLanguageCode)} translation{translationCount(category.translations, effectiveSourceLanguageCode) === 1 ? '' : 's'}
                        </span>
                      </div>
                      {canManageCategories && (
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded text-xl text-slate-400" aria-label={`Reorder ${categoryIds.get(category.id)} topic`}>
                          ⋮⋮
                        </span>
                      )}
                    </div>
                    <Link className="text-[15px] font-bold leading-5 text-slate-800 hover:text-brand-700 hover:underline" to={`/categories/${category.id}`}>
                      {categoryLabel(category, effectiveSourceLanguageCode)}
                    </Link>
                    <div className="flex items-center justify-end">
                      {canManageCategories ? (
                        <button
                          className={`rounded px-2 py-1 text-xs font-bold ${category.isActive ? 'text-rose-700 hover:bg-rose-50' : 'text-emerald-700 hover:bg-emerald-50'}`}
                          type="button"
                          disabled={busy}
                          onClick={() => toggleActive(category)}
                        >
                          {category.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      ) : <StatusBadge status={category.isActive ? 'ACTIVE' : 'INACTIVE'} />}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <div className={!selectedCategory && !formOpen ? 'hidden md:block' : ''}>
      {selectedCategory && (
        <div className="flex items-center justify-between gap-3">
          <button
            className="category-back-button inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-white shadow-sm"
            type="button"
            aria-label={
              selectedCategory.parentCategoryId
                ? 'Back to parent topic'
                : 'Back to all root topics'
            }
            onClick={() =>
              navigate(
                selectedCategory.parentCategoryId
                  ? `/categories/${selectedCategory.parentCategoryId}`
                  : '/categories'
              )
            }
          >
            <BackIcon />
          </button>
          {canManageCategories && effectiveSourceLanguageCode && (
            <span
              className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[10px] font-semibold text-slate-700 shadow-sm dark:border-slate-700 "
              title="Browsing language for this topic and its child topics"
              aria-label={`Browsing in: ${languages.find(language => language.code === effectiveSourceLanguageCode)?.name ?? effectiveSourceLanguageCode}`}
            >
              Browsing in: {languages.find(language => language.code === effectiveSourceLanguageCode)?.name ?? effectiveSourceLanguageCode}
            </span>
          )}
        </div>
      )}
      <header
className={`${selectedCategory
  ? 'category-detail-header rounded-t-2xl border-x border-t border-b-0 border-slate-200 bg-[linear-gradient(180deg,#fbe3ef_0%,#fdeff6_40%,#fef8fb_75%,#ffffff_100%)] p-5 dark:border-slate-700 dark:bg-none sm:p-6'
  : 'flex flex-wrap items-end justify-between gap-3'}`}
>
        <div className="min-w-0 flex-1">
          {selectedCategory && (
            <nav
  className="mb-4 hidden rounded-lg px-0 py-2 md:block"
  aria-label="Topic hierarchy"
>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                <span className="rounded-md border border-rose-100 bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate- dark:border-slate-700 ">
                  Topic location
                </span>
                <ol className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 p-0 text-xs">
                  {selectedTrail.map((topic, index) => (
                    <li className="flex items-center gap-2" key={topic.id}>
                      {(index > 0 || selectedTrail.length === 1) && (
                        <span className="text-slate-400" aria-hidden="true">
                          ›
                        </span>
                      )}
                      {topic.id === selectedCategory.id ? (
                        <span className="font-normal text-black" aria-current="page">
                          {categoryLabel(topic, effectiveSourceLanguageCode)}
                        </span>
                      ) : (
                        <Link
                          className="font-normal text-black hover:underline"
                          to={`/categories/${topic.id}`}
                        >
                          {categoryLabel(topic, effectiveSourceLanguageCode)}
                        </Link>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            </nav>
          )}
          <h1 className="category-detail-title mb-2 mt-0 font-serif text-3xl font-medium text-ink">
            {selectedCategory
              ? categoryLabel(selectedCategory, effectiveSourceLanguageCode)
              : 'Categories'}
          </h1>
          {selectedCategory && !isScopedTranslator && isSpecialActionPage && (
            <p className="mb-0 mt-2 text-xs text-slate-500">
              {isAppDownloadPage
                ? 'Manage this app download option.'
                : 'Manage this question/idea submission option.'}
            </p>
          )}
        </div>
        {!selectedCategory && canManageCategories && (
          <button
            className="inline-flex min-h-10 items-center rounded-lg bg-brand-600 px-4 text-xs font-bold text-white hover:bg-brand-700"
            type="button"
            onClick={startRootTopic}
          >
            Add root topic
          </button>
        )}
      </header>

      {isScopedTranslator && selectedCategory && (
        <section className="grid gap-3 rounded-xl border border-indigo-100 bg-white p-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-[11px] font-bold text-slate-700">
            Translate from
            <select
              className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs"
              value={effectiveSourceLanguageCode}
              onChange={event => setSourceLanguageCode(event.target.value)}
              disabled={
                !translatorSourceLanguages.length ||
                Boolean(translationTarget) ||
                Boolean(articleTranslationTarget)
              }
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
              disabled={
                !translatorTargetLanguages.length ||
                Boolean(translationTarget) ||
                Boolean(articleTranslationTarget)
              }
            >
              {translatorTargetLanguages.map(language => (
                <option key={language.code} value={language.code}>
                  {language.name}
                </option>
              ))}
            </select>
          </label>
          {(!effectiveTargetLanguageCode ||
            !translatorTargetLanguages.length ||
            !translatorSourceLanguages.length) && (
            <p className="m-0 text-xs text-amber-800 sm:col-span-2">
              Ask a Super Admin to assign an active target language different from your source
              language.
            </p>
          )}
        </section>
      )}
      {isScopedTranslator && !selectedCategory && (
        <p className="m-0 rounded-lg border border-indigo-100 bg-indigo-50 p-3 text-xs text-indigo-900">
          Select a topic to translate.
        </p>
      )}

      {categoryId && !resource.loading && !selectedCategory && (
        <section
          className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900"
          role="alert"
        >
          <p className="m-0">This topic could not be found.</p>
          <button
            className="mt-3 inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-amber-100"
            type="button"
            aria-label="Return to root topics"
            onClick={() => navigate('/categories')}
          >
            <BackIcon />
          </button>
        </section>
      )}

      {selectedCategory && (
        <section className={`${!isScopedTranslator ? '!-mt-5 rounded-b-2xl rounded-t-none border-x border-b border-t-0 border-slate-200 bg-white px-5 pb-5 pt-3 shadow-sm dark:border-slate-700 ' : 'rounded-xl border border-slate-200 bg-white p-4'} flex flex-wrap items-center gap-2`}>
          {canManageCategories && !isSpecialActionPage && !selectedCategory.articleCount && (
            <button
              className="rounded-lg bg-brand-600 px-3 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50"
              type="button"
              disabled={busy}
              onClick={() => startSubtopic(selectedCategory)}
            >
              Add Subtopic
            </button>
          )}
          {canManageCategories &&
            !isSpecialActionPage &&
            !selectedCategory.subcategories?.length &&
            managedArticleItems.length === 0 && (
              <button
                className="rounded-lg border border-indigo-200 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
                type="button"
                disabled={busy || formOpen}
                onClick={startArticleCreation}
              >
                Add article
              </button>
            )}
          {canManageCategories && (
            <button
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              type="button"
              onClick={() => startEdit(selectedCategory)}
            >
              Edit topic
            </button>
          )}
          {canManageCategories && (
            <button
              className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
              type="button"
              disabled={busy}
              onClick={() => openCategoryTranslation(selectedCategory)}
            >
              Translate topic
            </button>
          )}
          {roles.includes('SUPER_ADMIN') && (
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
              <input
                className="h-4 w-4 accent-brand-600"
                type="checkbox"
                checked={showCategoryTranslation}
                onChange={event => setShowCategoryTranslation(event.target.checked)}
              />
              See translation
            </label>
          )}
          {isScopedTranslator && selectedSourceTranslation && (
            <button
              className="rounded-lg border border-indigo-200 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
              type="button"
              disabled={busy || !effectiveTargetLanguageCode}
              onClick={() => startAddingTranslation(selectedCategory)}
            >
              {selectedCategory.translations.some(
                item => item.langCode === effectiveTargetLanguageCode
              )
                ? `Edit ${languages.find(l => l.code === effectiveTargetLanguageCode)?.name ?? effectiveTargetLanguageCode} translation`
                : `Add ${languages.find(l => l.code === effectiveTargetLanguageCode)?.name ?? effectiveTargetLanguageCode} translation`}
            </button>
          )}
          {isScopedTranslator && !selectedSourceTranslation && (
            <p className="m-0 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              This topic has no {languages.find(l => l.code === effectiveSourceLanguageCode)?.name ?? effectiveSourceLanguageCode} source translation, so
              there is no source text to translate here.
            </p>
          )}
          {canManageCategories && (
            <button
              className="ml-auto rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
              type="button"
              disabled={busy}
              onClick={() => deleteCategory(selectedCategory)}
            >
              Delete topic
            </button>
          )}
          {canManageCategories && selectedCategory.actionType === 'TOPIC' && (
            <div className="order-last flex w-full flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-700">
              <div className="flex min-h-9 flex-1 basis-[calc(50%-0.5rem)] items-center px-2">
                <label className="inline-flex cursor-pointer items-center gap-3 text-xs font-semibold text-slate-700">
                  <span>Enable App Download</span>
                  <input
                    className="peer sr-only"
                    type="checkbox"
                    role="switch"
                    checked={Boolean(selectedCategory.showAppDownload)}
                    disabled={busy}
                    onChange={event =>
                      toggleCategoryAppDownload(selectedCategory, event.target.checked)
                    }
                  />
                  <span
                    aria-hidden="true"
                    className="relative h-5 w-9 shrink-0 cursor-pointer rounded-full bg-slate-300 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-brand-600 peer-checked:after:translate-x-4 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 peer-focus-visible:ring-offset-2 peer-disabled:opacity-50"
                  />
                </label>
              </div>
              {hasQuestionSubmissionTopicChild && (
                <div className="flex min-h-9 flex-1 basis-[calc(50%-0.5rem)] items-center px-2">
                  <label className="inline-flex cursor-pointer items-center gap-3 text-xs font-semibold text-slate-700">
                    <span>Enable Questions</span>
                    <input
                      className="peer sr-only"
                      type="checkbox"
                      role="switch"
                      checked={Boolean(selectedCategory.showQuestionSubmission)}
                      disabled={busy}
                      onChange={event =>
                        toggleCategoryQuestionSubmission(selectedCategory, event.target.checked)
                      }
                    />
                    <span
                      aria-hidden="true"
                      className="relative h-5 w-9 shrink-0 cursor-pointer rounded-full bg-slate-300 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-brand-600 peer-checked:after:translate-x-4 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 peer-focus-visible:ring-offset-2 peer-disabled:opacity-50"
                    />
                  </label>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {canManageCategories && articleCreationOpen && selectedCategory && (
        <section
          className="scroll-mt-5 rounded-xl border border-indigo-200 bg-white p-5 sm:p-6"
          ref={articleCreationSectionRef}
          aria-labelledby="category-article-form-title"
        >
          <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <h2
              id="category-article-form-title"
              className="m-0 font-serif text-2xl font-medium text-slate-700"
            >
              {articleEditingTarget?.translations?.some(t => t.langCode === articleCreationForm.langCode)
                ? 'Edit article'
                : 'Create article'}
            </h2>
            {articleCreationForm.langCode &&
            articleCreationForm.langCode === effectiveSourceLanguageCode ? (
              <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
                {languages.find(language => language.code === articleCreationForm.langCode)?.name ??
                  'Unknown language'}
              </span>
            ) : (
              <div className="flex items-center gap-2">
                <label
                  htmlFor="category-article-lang-select"
                  className="text-xs font-semibold text-slate-600"
                >
                  Article language:
                </label>
                <select
                  id="category-article-lang-select"
                  className="min-h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-50"
                  value={articleCreationForm.langCode}
                  onChange={event => {
                    const newLang = event.target.value;
                    const existingTranslation = articleEditingTarget?.translations?.find(
                      item => item.langCode === newLang
                    );
                    setArticleCreationForm({
                      langCode: newLang,
                      title: existingTranslation?.title ?? '',
                      body: existingTranslation?.body ?? '',
                      mediaUrl: existingTranslation?.mediaUrl ?? '',
                    });
                    setArticleCreationError('');
                  }}
                >
                  {!articleCreationForm.langCode && (
                    <option value="">Select language…</option>
                  )}
                  {parentArticleLanguages.map(language => {
                    const isTranslated = articleEditingTarget?.translations?.some(
                      item => item.langCode === language.code
                    );
                    return (
                      <option value={language.code} key={language.code}>
                        {language.name}
                        {articleEditingTarget
                          ? isTranslated
                            ? ' — Translated (Edit)'
                            : ' — Not translated (Add)'
                          : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
            )}
          </header>
          <form className="grid gap-4" onSubmit={saveArticleCreation}>
            <FormField
              id="category-article-title"
              label="Title"
              required
              maxLength={250}
              value={articleCreationForm.title}
              onChange={event =>
                setArticleCreationForm({ ...articleCreationForm, title: event.target.value })
              }
            />
            <TextAreaField
              id="category-article-body"
              label="Content body"
              required
              maxLength={20000}
              rows={8}
              value={articleCreationForm.body}
              onChange={event =>
                setArticleCreationForm({ ...articleCreationForm, body: event.target.value })
              }
            />
            <FormField
              id="category-article-media-url"
              label="Media URL (optional)"
              type="url"
              maxLength={2000}
              value={articleCreationForm.mediaUrl}
              onChange={event =>
                setArticleCreationForm({ ...articleCreationForm, mediaUrl: event.target.value })
              }
              placeholder="https://…"
            />
            {articleCreationError && (
              <p className="m-0 text-xs text-rose-700" role="alert">
                {articleCreationError}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs disabled:opacity-50"
                type="button"
                disabled={busy}
                onClick={cancelArticleCreation}
              >
                Cancel
              </button>
              <button
                className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50"
                type="submit"
                disabled={busy || !articleCreationForm.langCode}
              >
                {busy
                  ? 'Saving…'
                  : articleEditingTarget?.translations?.some(t => t.langCode === articleCreationForm.langCode)
                    ? 'Save changes'
                    : 'Create draft'}
              </button>
            </div>
          </form>
        </section>
      )}

      {roles.includes('SUPER_ADMIN') && selectedCategory && showCategoryTranslation && (
            <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="mb-1 mt-0 font-serif text-lg font-medium text-slate-700">
                    Category translations
                  </h2>
                  <p className="m-0 text-xs text-slate-500">
                    {categoryTranslations.length
                      ? `${categoryTranslations.length} translation${categoryTranslations.length === 1 ? '' : 's'} available for this category.`
                      : 'This category has no translations yet.'}
                  </p>
                </div>
                <label className="grid min-w-52 gap-1.5 text-[11px] font-bold text-slate-700">
                  View translation
                  <select
                    className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs"
                    value={viewTranslationLanguageCode}
                    onChange={event => setViewTranslationLanguageCode(event.target.value)}
                    disabled={!categoryTranslations.length}
                  >
                    {!categoryTranslations.some(
                      item => item.langCode === viewTranslationLanguageCode
                    ) && <option value="">Select a language</option>}
                    {categoryTranslations.map(item => {
                      const language = languages.find(entry => entry.code === item.langCode);
                      return (
                        <option key={item.langCode} value={item.langCode}>
                          {language?.name ?? 'Unknown language'}
                        </option>
                      );
                    })}
                  </select>
                </label>
              </div>
              {!categoryTranslations.length && (
                <p className="mb-0 mt-4 rounded-lg bg-slate-50 p-4 text-xs text-slate-500">
                  There are no translations for this category yet.
                </p>
              )}
              {selectedViewTranslation && (
                <>
                  {selectedTranslationHidden && (
                    <p
                      className="mb-0 mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900"
                      role="status"
                    >
                      {HIDDEN_TRANSLATION_MESSAGE}
                    </p>
                  )}
                  <dl className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-4 text-xs sm:grid-cols-2">
                    <div>
                      <dt className="font-bold text-slate-500">Button name</dt>
                      <dd className="mb-0 mt-1 whitespace-pre-wrap text-slate-800">
                        {selectedViewTranslation.name || '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-bold text-slate-500">Heading / question</dt>
                      <dd className="mb-0 mt-1 whitespace-pre-wrap text-slate-800">
                        {selectedViewTranslation.heading || '—'}
                      </dd>
                    </div>
                  </dl>
                </>
              )}
              {Boolean(categoryTranslations.length && !selectedViewTranslation) && (
                <p className="mb-0 mt-4 rounded-lg bg-slate-50 p-4 text-xs text-slate-500">
                  Select a language with an available translation to view it.
                </p>
              )}
            </section>
          )}

      {(error ||
        (!resource.error && !articleResource.error && (languagesResource.error || ageGroupsResource.error || religionsResource.error)) ||
        (resource.error && visibleCategories.length > 0) ||
        (articleResource.error && articleItems.length > 0)) && (
        <div
          className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
          role="alert"
        >
          <span>
            {formatErrorMessage(
              error ||
              (resource.error && visibleCategories.length > 0 ? resource.error : null) ||
              (articleResource.error && articleItems.length > 0 ? articleResource.error : null) ||
              languagesResource.error ||
              ageGroupsResource.error ||
              religionsResource.error
            )}
          </span>
          <button
            className="font-bold text-brand-700"
            type="button"
            onClick={() => {
              setError('');
              resource.reload().catch(() => {});
              articleResource.reload().catch(() => {});
              languagesResource.reload().catch(() => {});
              ageGroupsResource.reload().catch(() => {});
              religionsResource.reload().catch(() => {});
            }}
          >
            Retry
          </button>
        </div>
      )}

      {(!categoryId ||
        (selectedCategory &&
          !isSpecialActionPage &&
          (visibleCategories.length > 0 || !selectedCategory.articleCount))) && (
        <div className="space-y-4">
          {!categoryId && (
            <div className="flex flex-col justify-between gap-4 py-3 sm:flex-row sm:items-end sm:py-4">
              <div className="grid gap-1.5">
                <label className="text-[11px] font-semibold text-slate-600" htmlFor="browse-language-select">
                  Browse Language
                </label>
                <select
                  id="browse-language-select"
                  className="h-10 w-full max-w-sm rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-50"
                  value={effectiveSourceLanguageCode}
                  onChange={event => {
                    const newLang = event.target.value;
                    setSourceLanguageCode(newLang);
                    try { localStorage.setItem('tenalink_category_browse_lang', newLang); } catch (_) {}
                  }}
                >
                  {activeLanguages.map(language => (
                    <option key={language.code} value={language.code}>
                      {language.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid justify-items-start gap-1.5 sm:justify-items-end">
                <span className="w-full text-left text-[11px] font-semibold text-slate-600">Filter by Sex</span>
                <div
                  className="inline-flex h-10 w-full max-w-xs items-center rounded-lg border border-slate-200 bg-white p-1 text-xs font-medium"
                  role="group"
                  aria-label="Filter by sex"
                >
                  {[
                    ['all', 'All'],
                    ['female', 'Female'],
                    ['male', 'Male'],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={sexFilter === value}
                      className={`h-full flex-1 rounded-md px-3 transition-colors ${
                        sexFilter === value
                          ? 'bg-brand-600 font-bold text-white shadow-sm'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                      onClick={() => setSexFilter(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
          <section className="rounded-xl border border-slate-200 bg-white p-3 sm:p-5">
            <DataTable
              columns={columns}
              rows={localizedVisibleCategories}
              loading={resource.loading}
              error={resource.error}
              onRetry={() => resource.reload().catch(() => {})}
              rowDrag={{
                canDrag: () => canManageCategories && !busy && visibleCategories.length > 1,
                getLabel: category => categoryLabel(category, effectiveSourceLanguageCode),
                draggedId: draggedCategoryId,
                overId: dragOverCategoryId,
                onDragStart: category => setDraggedCategoryId(category.id),
                onDragOver: category => setDragOverCategoryId(category.id),
                onDragEnd: () => {
                  setDraggedCategoryId(null);
                  setDragOverCategoryId(null);
                },
                onDrop: (category, touchDraggedCategory) => {
                  const draggedCategory = touchDraggedCategory ?? categories.find(item => item.id === draggedCategoryId);
                  setDraggedCategoryId(null);
                  setDragOverCategoryId(null);
                  if (draggedCategory && draggedCategory.id !== category.id) {
                    reorderCategoryAtTarget(draggedCategory, category);
                  }
                },
              }}
              emptyTitle={selectedCategory ? 'No child topics yet' : 'No root topics yet'}
              emptyDescription={
                selectedCategory
                  ? isScopedTranslator
                    ? ''
                    : 'Add a child topic to continue this branch of the topic hierarchy.'
                  : 'Create the first root topic to organize the content library.'
              }
            />
          </section>
        </div>
      )}
      {canManageCategories &&
        selectedCategory &&
        !isSpecialActionPage &&
        !selectedCategory.subcategories?.length &&
        ((selectedCategory.articleCount ?? 0) > 0 || managedArticleItems.length > 0) && (
          <section className="rounded-xl border border-indigo-100 bg-white p-3 sm:p-5">
            <div className="mb-3">
              <h2 className="mb-1 mt-0 font-serif text-xl font-medium text-slate-700">Articles</h2>
            </div>
            {!(articleResource.error && managedArticleItems.length === 0) && (
              <DataTable
                columns={managedArticleColumns}
                rows={managedArticleItems}
                loading={articleResource.loading}
                emptyTitle="No article in this language yet"
                emptyDescription={`This topic has content in other languages, but no ${languages.find(l => l.code === effectiveSourceLanguageCode)?.name || effectiveSourceLanguageCode} article yet. Click "Add article" above to create it.`}
              />
            )}
            {!articleResource.loading && !articleResource.error && managedArticleItems.length > 0 && (
              <Pagination
                page={articleResource.page}
                limit={articleResource.limit}
                total={articleResource.total}
                totalPages={articleResource.totalPages}
                onPageChange={articleResource.setPage}
                label="articles"
              />
            )}
          </section>
        )}
      {isQuestionSubmissionPage && (
        <section className="rounded-xl border border-violet-100 bg-violet-50 p-4 text-xs text-violet-900">
          This terminal option collects user questions or ideas for staff review. Submissions appear
          in the Questions queue.
        </section>
      )}

      {isScopedTranslator &&
        selectedCategory &&
        !isSpecialActionPage &&
        !selectedCategory.subcategories?.length && (
          <section className="rounded-xl border border-indigo-100 bg-white p-3 sm:p-5">
            <div className="mb-4">
              <h2 className="mb-1 mt-0 font-serif text-xl font-medium text-slate-700">
                Article translations
              </h2>
              <p className="m-0 text-xs text-slate-500">
                Source:{' '}
                {languages.find(language => language.code === effectiveSourceLanguageCode)?.name ??
                  effectiveSourceLanguageCode}{' '}
                · Target:{' '}
                {languages.find(language => language.code === effectiveTargetLanguageCode)?.name ??
                  effectiveTargetLanguageCode}
              </p>
            </div>
            <DataTable
              columns={articleColumns}
              rows={articleItems}
              loading={articleResource.loading}
              error={articleResource.error}
              onRetry={() => articleResource.reload().catch(() => {})}
              emptyTitle="No source-language articles here"
              emptyDescription="Articles in this leaf topic that have a translation in the selected source language will appear here."
            />
            <Pagination
              page={articleResource.page}
              limit={articleResource.limit}
              total={articleResource.total}
              totalPages={articleResource.totalPages}
              onPageChange={articleResource.setPage}
              label="articles"
            />
          </section>
        )}
      {canManageCategories &&
        formOpen &&
        (!isSpecialActionPage || editing?.id === selectedCategory.id) && (
          <section
            id="category-form"
            ref={formSectionRef}
            className={`rounded-xl border bg-white p-5 sm:p-6 ${Object.keys(fieldErrors).length || error ? 'border-rose-400 ring-2 ring-rose-100' : 'border-slate-200'}`}
          >
            <h2 className="mb-4 mt-0 font-serif text-xl font-medium text-slate-700">
              {editing && editing.translations?.some(t => t.langCode === form.langCode)
                ? editing.actionType === 'APP_DOWNLOAD' || form.actionType === 'APP_DOWNLOAD'
                  ? 'Edit app download button'
                  : editing.actionType === 'QUESTION_SUBMISSION' ||
                      form.actionType === 'QUESTION_SUBMISSION'
                    ? 'Edit question/idea option'
                    : `Edit ${form.parentCategoryId ? 'subtopic' : 'root topic'}`
                : form.actionType === 'APP_DOWNLOAD'
                  ? 'Create app download button'
                  : form.actionType === 'QUESTION_SUBMISSION'
                    ? 'Create question/idea option'
                    : `Create ${form.parentCategoryId ? 'subtopic' : 'root topic'}`}
            </h2>
            <form className="grid gap-4 md:grid-cols-2" onSubmit={saveCategory}>
              <FormField
                id="category-slug"
                label="Topic ID"
                value={form.slug}
                onChange={event => setForm({ ...form, slug: event.target.value })}
                required={!editing}
                maxLength={100}
                placeholder="Unique ID used to identify this topic"
                title="Optional identifier for this topic. It can use any language and may be reused by other topics."
                error={fieldErrors.slug}
                autoComplete="off"
              />
              <FormField
                id="category-lang"
                label={editing ? 'Translation language' : 'Language'}
                className="!gap-0"
                error={fieldErrors.langCode}
              >
                  <select
                    className="m-0 mt-[6px] h-10 min-h-10 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs leading-4"
                    aria-invalid={Boolean(fieldErrors.langCode)}
                    aria-describedby={fieldErrors.langCode ? 'category-lang-error' : undefined}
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
                        name: existing?.name ?? (editing ? '' : form.name),
                        heading: existing?.heading ?? (editing ? '' : form.heading),
                        submissionConfirmation: existing?.submissionConfirmation ?? '',
                      });
                    }}
                  >
                    {formLanguages.map(language => (
                      <option value={language.code} key={language.code}>
                        {language.name}{language.isActive ? '' : ' — inactive'}
                      </option>
                    ))}
                  </select>
              </FormField>
              <FormField
                id="category-name"
                label="Display name"
                className="self-start"
                value={form.name}
                onChange={event => setForm({ ...form, name: event.target.value })}
                required
                maxLength={150}
                placeholder="Topic name shown to users in the bot"
                error={fieldErrors.name}
              />
              {form.actionType === 'TOPIC' && (
                <FormField
                  id="category-heading"
                  label={
                    form.parentCategoryId
                      ? 'Heading / question shown when users open this topic'
                      : 'Question shown above root topics for matching users'
                  }
                  hint={
                    matchingHeadingTopic
                      ? `A matching topic, “${matchingHeadingTopic.slug}”, already uses this question for the selected language and audience.`
                      : undefined
                  }
                  error={fieldErrors.heading}
                >
                  <textarea
                    className="min-h-10 w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-ink outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-50"
                    id="category-heading"
                    rows={2}
                    value={form.heading}
                    onChange={event => setForm({ ...form, heading: event.target.value })}
                    maxLength={500}
                    placeholder="What would you like to know about this topic?"
                    aria-invalid={Boolean(fieldErrors.heading)}
                    aria-describedby={[
                      'category-heading-hint',
                      fieldErrors.heading && 'category-heading-error',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  />
                </FormField>
              )}
              {form.actionType === 'QUESTION_SUBMISSION' && (
                <FormField
                  id="category-submission-confirmation"
                  label="Message shown after a question or idea is submitted"
                  error={fieldErrors.submissionConfirmation}
                >
                  <textarea
                    className="min-h-20 w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-ink outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-50"
                    id="category-submission-confirmation"
                    required
                    maxLength={2000}
                    rows={3}
                    value={form.submissionConfirmation}
                    onChange={event =>
                      setForm({ ...form, submissionConfirmation: event.target.value })
                    }
                    aria-invalid={Boolean(fieldErrors.submissionConfirmation)}
                  />
                </FormField>
              )}
              <div className="grid gap-2 md:col-span-2">
                <label className="flex items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={event => setForm({ ...form, isActive: event.target.checked })}
                  />
                  Active and available to users
                </label>
                {fieldErrors.isActive && (
                  <small className="text-[10px] text-rose-700" role="alert">
                    {fieldErrors.isActive}
                  </small>
                )}
                {editing?.actionType === 'QUESTION_SUBMISSION' && (
                  <label className="flex items-center gap-2 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={form.actionType === 'QUESTION_SUBMISSION'}
                      onChange={event =>
                        setForm({
                          ...form,
                          actionType: event.target.checked ? 'QUESTION_SUBMISSION' : 'TOPIC',
                          heading: event.target.checked ? '' : form.heading,
                        })
                      }
                    />
                    Keep this legacy question / idea action category
                  </label>
                )}
                {fieldErrors.actionType && (
                  <small className="text-[10px] text-rose-700" role="alert">
                    {fieldErrors.actionType}
                  </small>
                )}
              </div>
              <fieldset
                className={`grid gap-3 rounded-lg border p-3 md:col-span-2 ${fieldErrors.targetAgeGroups || fieldErrors.targetGenders || fieldErrors.targetReligions ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'}`}
              >
                <legend className="px-1 text-[11px] font-bold text-slate-700">
                  Audience targeting
                </legend>
                {childHasOutOfParentTargets && (
                  <p className="m-0 text-[10px] font-medium text-amber-700" role="status">
                    Match the parent’s age groups and religions, and keep gender within the
                    parent’s allowed values.
                  </p>
                )}
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="grid content-start gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-[10px] text-slate-600">Age groups</strong>
                      <button
                        className="p-0 text-[10px] font-semibold text-brand-700 hover:underline"
                        type="button"
                        onClick={() => selectAllAudience('targetAgeGroups')}
                      >
                        Select all
                      </button>
                    </div>
                    {ageGroupChoices.map(option => (
                      <label
                        className="flex items-center gap-2 text-[11px] text-slate-600"
                        key={option.code}
                      >
                        <input
                          type="checkbox"
                          checked={form.targetAgeGroups.includes(option.code)}
                          disabled={
                            Boolean(form.parentCategoryId) &&
                            !form.targetAgeGroups.includes(option.code)
                          }
                          onChange={() => updateAudienceTarget('targetAgeGroups', option.code)}
                        />
                        {optionLabel(option, form.langCode)}
                        {!option.isActive
                          ? ' (inactive)'
                          : parentAgeGroups.length > 0 &&
                              !parentAgeGroups.includes(option.code) &&
                              form.targetAgeGroups.includes(option.code)
                            ? ' (outside parent audience)'
                            : ''}
                      </label>
                    ))}
                    {ageGroupChoices.length === 0 && (
                      <span className="text-[10px] text-slate-400">
                        No active age groups configured.
                      </span>
                    )}
                  </div>
                  <div className="grid content-start gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-[10px] text-slate-600">Gender</strong>
                      <button
                        className="p-0 text-[10px] font-semibold text-brand-700 hover:underline"
                        type="button"
                        onClick={() => selectAllAudience('targetGenders')}
                      >
                        Select all
                      </button>
                    </div>
                    {['male', 'female'].map(value => (
                      <label
                        className="flex items-center gap-2 text-[11px] text-slate-600"
                        key={value}
                      >
                        <input
                          type="checkbox"
                          checked={form.targetGenders.includes(value)}
                          disabled={
                            !form.targetGenders.includes(value) &&
                            parentGenders.length > 0 &&
                            !parentGenders.includes(value)
                          }
                          onChange={() => updateAudienceTarget('targetGenders', value)}
                        />
                        {value === 'male' ? 'Male' : 'Female'}
                        {parentGenders.length > 0 &&
                        !parentGenders.includes(value) &&
                        form.targetGenders.includes(value)
                          ? ' (outside parent audience)'
                          : ''}
                      </label>
                    ))}
                  </div>
                  <div className="grid content-start gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-[10px] text-slate-600">Religion</strong>
                      <button
                        className="p-0 text-[10px] font-semibold text-brand-700 hover:underline"
                        type="button"
                        onClick={() => selectAllAudience('targetReligions')}
                      >
                        Select all
                      </button>
                    </div>
                    {religionChoices.map(option => (
                      <label
                        className="flex items-center gap-2 text-[11px] text-slate-600"
                        key={option.code}
                      >
                        <input
                          type="checkbox"
                          checked={form.targetReligions.includes(option.code)}
                          disabled={
                            Boolean(form.parentCategoryId) &&
                            !form.targetReligions.includes(option.code)
                          }
                          onChange={() => updateAudienceTarget('targetReligions', option.code)}
                        />
                        {optionLabel(option, form.langCode)}
                        {!option.isActive
                          ? ' (inactive)'
                          : parentReligions.length > 0 &&
                              !parentReligions.includes(option.code) &&
                              form.targetReligions.includes(option.code)
                            ? ' (outside parent audience)'
                            : ''}
                      </label>
                    ))}
                    {religionChoices.length === 0 && (
                      <span className="text-[10px] text-slate-400">
                        No active religions configured.
                      </span>
                    )}
                  </div>
                </div>
                {(fieldErrors.targetAgeGroups ||
                  fieldErrors.targetGenders ||
                  fieldErrors.targetReligions) && (
                  <p className="m-0 text-[10px] text-rose-700" role="alert">
                    {fieldErrors.targetAgeGroups ||
                      fieldErrors.targetGenders ||
                      fieldErrors.targetReligions}
                  </p>
                )}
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
                  disabled={
                    busy ||
                    languagesResource.loading ||
                    ageGroupsResource.loading ||
                    religionsResource.loading ||
                    !formLanguages.length
                  }
                >
                  {busy
                    ? 'Saving…'
                    : editing && editing.translations?.some(t => t.langCode === form.langCode)
                      ? 'Save changes'
                      : form.actionType === 'APP_DOWNLOAD'
                        ? 'Create app download button'
                        : form.actionType === 'QUESTION_SUBMISSION'
                          ? 'Create question/idea option'
                          : form.parentCategoryId
                            ? 'Save'
                            : 'Create root topic'}
                </button>
              </div>
            </form>
          </section>
        )}

      {articleTranslationTarget && (
        <div
          className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/40 p-4"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !busy) setArticleTranslationTarget(null);
          }}
        >
          <section
            className="my-6 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="article-translation-title"
          >
            <h2
              id="article-translation-title"
              className="mb-4 mt-0 font-serif text-xl font-medium text-slate-700"
            >
              {articleTranslationTarget.translations.some(
                item => item.langCode === effectiveTargetLanguageCode
              )
                ? 'Edit'
                : 'Add'}{' '}
              {languages.find(language => language.code === effectiveTargetLanguageCode)?.name ?? effectiveTargetLanguageCode} article translation
            </h2>
            <div className="mb-4 rounded-lg border border-indigo-100 bg-indigo-50 p-3 text-xs text-slate-700">
              <strong className="block">
                Source ·{' '}
                {languages.find(language => language.code === effectiveSourceLanguageCode)?.name ??
                  effectiveSourceLanguageCode}
              </strong>
              <p className="mb-2 mt-1 font-semibold">
                {
                  articleTranslationTarget.translations.find(
                    item => item.langCode === effectiveSourceLanguageCode
                  )?.title
                }
              </p>
              <p className="m-0 max-h-40 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                {
                  articleTranslationTarget.translations.find(
                    item => item.langCode === effectiveSourceLanguageCode
                  )?.body
                }
              </p>
            </div>
            {hasUntranslatedAncestor(
              articleTranslationTarget.categoryId,
              effectiveTargetLanguageCode,
              categories,
              true
            ) && (
              <p
                className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900"
                role="status"
              >
                {HIDDEN_TRANSLATION_MESSAGE}
              </p>
            )}
            <form className="grid gap-4" onSubmit={saveArticleTranslation}>
              <FormField
                id="article-translation-title-input"
                label="Translated article title"
                required
                maxLength={250}
                value={articleTranslationForm.title}
                onChange={event =>
                  setArticleTranslationForm({
                    ...articleTranslationForm,
                    title: event.target.value,
                  })
                }
              />
              <TextAreaField
                id="article-translation-body-input"
                label="Translated article body"
                required
                maxLength={20000}
                rows={8}
                value={articleTranslationForm.body}
                onChange={event =>
                  setArticleTranslationForm({ ...articleTranslationForm, body: event.target.value })
                }
              />
              <FormField
                id="article-translation-media-input"
                label="Media URL (optional)"
                type="url"
                maxLength={2000}
                value={articleTranslationForm.mediaUrl}
                onChange={event =>
                  setArticleTranslationForm({
                    ...articleTranslationForm,
                    mediaUrl: event.target.value,
                  })
                }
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
                  disabled={busy}
                  onClick={() => setArticleTranslationTarget(null)}
                >
                  Cancel
                </button>
                <button
                  className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                  type="submit"
                  disabled={busy || !effectiveTargetLanguageCode || articleTranslationBlocked}
                >
                  {busy ? 'Saving…' : 'Submit translation'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {translationTarget && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setTranslationTarget(null);
          }}
        >
          <section
            className={`max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border bg-white p-6 shadow-2xl ${Object.keys(fieldErrors).length ? 'border-rose-400 ring-2 ring-rose-100' : 'border-transparent'}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="translation-title"
          >
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h2 id="translation-title" className="m-0 font-serif text-xl font-medium text-slate-900">
                  {translationMode === 'edit' ? 'Edit Topic Translation' : 'Add Topic Translation'}
                </h2>
                <p className="mb-0 mt-1 text-xs text-slate-500">
                  Original language: <strong className="text-slate-800">{targetSourceLangName}</strong>
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                Target: <span className="text-brand-700 font-bold">{targetLangName}</span>
              </span>
            </div>

            {hasUntranslatedAncestor(translationTarget.id, translation.langCode, categories) && (
              <p
                className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900"
                role="status"
              >
                {HIDDEN_TRANSLATION_MESSAGE}
              </p>
            )}

            <form className="grid gap-4" onSubmit={saveTranslation}>
              {translationTarget.actionType && translationTarget.actionType !== 'TOPIC' && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                  <span className="font-semibold text-slate-700">Category special action:</span>{' '}
                  {translationTarget.actionType === 'APP_DOWNLOAD' && 'Show app download button'}
                  {translationTarget.actionType === 'QUESTION_SUBMISSION' && 'Show question / idea submission option'}
                  <span className="ml-1 text-slate-400">(shared across all languages)</span>
                </div>
              )}

              {/* Target Language Selection */}
              {isScopedTranslator ? (
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                  <span className="font-semibold text-slate-700">Translating into:</span>{' '}
                  <span className="font-bold text-brand-700">{targetLangName}</span>
                </div>
              ) : (
                <div className="grid gap-1.5">
                  <label className="text-[11px] font-bold text-slate-700" htmlFor="target-lang-select">
                    Translate into language *
                  </label>
                  {translationAvailableLanguages.length === 0 ? (
                    <p className="m-0 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs italic text-slate-500">
                      No other active languages available to translate into.
                    </p>
                  ) : (
                    <select
                      id="target-lang-select"
                      className="min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-ink outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-50"
                      aria-invalid={Boolean(fieldErrors.langCode)}
                      value={translation.langCode}
                      onChange={event => {
                        const selectedLang = event.target.value;
                        setFieldErrors({ ...fieldErrors, langCode: undefined });
                        const existing = translationTarget.translations.find(
                          item => item.langCode === selectedLang
                        );
                        setTranslationMode(existing ? 'edit' : 'add');
                        setTranslation({
                          langCode: selectedLang,
                          name: existing?.name ?? '',
                          heading: existing?.heading ?? '',
                          submissionConfirmation: existing?.submissionConfirmation ?? '',
                        });
                      }}
                    >
                      {translationAvailableLanguages.map(language => {
                        const isTranslated = translationTarget.translations.some(
                          item => item.langCode === language.code
                        );
                        return (
                          <option value={language.code} key={language.code}>
                            {language.name} {isTranslated ? '— Translated (Edit)' : '— Not translated (Add)'}
                          </option>
                        );
                      })}
                    </select>
                  )}
                  {fieldErrors.langCode && (
                    <small className="text-[10px] font-normal text-rose-700" role="alert">
                      {fieldErrors.langCode}
                    </small>
                  )}
                </div>
              )}

              {/* Display Name: Original vs Translated */}
              <div className="grid gap-2 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">Display name</span>
                  <span className="text-[10px] text-slate-400">Max 150 characters</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="block text-[10px] font-semibold text-slate-500 mb-1">
                      Original ({targetSourceLangName})
                    </span>
                    <div className="min-h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 select-all">
                      {targetSourceTranslation?.name || <span className="italic text-slate-400">Not provided</span>}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-brand-700 mb-1" htmlFor="new-translation-name">
                      Translate to {targetLangName} *
                    </label>
                    <input
                      id="new-translation-name"
                      className="min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-ink outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-50"
                      required
                      value={translation.name}
                      onChange={event => setTranslation({ ...translation, name: event.target.value })}
                      maxLength={150}
                      placeholder={`Enter display name in ${targetLangName}`}
                      aria-invalid={Boolean(fieldErrors.name)}
                    />
                    {fieldErrors.name && (
                      <small className="mt-1 block text-[10px] text-rose-700" role="alert">
                        {fieldErrors.name}
                      </small>
                    )}
                  </div>
                </div>
              </div>

              {/* Heading / Question: Original vs Translated */}
              <div className="grid gap-2 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">Heading / question</span>
                  <span className="text-[10px] text-slate-400">Max 500 characters</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="block text-[10px] font-semibold text-slate-500 mb-1">
                      Original ({targetSourceLangName})
                    </span>
                    <div className="min-h-20 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 whitespace-pre-wrap select-all">
                      {targetSourceTranslation?.heading || <span className="italic text-slate-400">Not provided</span>}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-brand-700 mb-1" htmlFor="new-translation-heading">
                      Translate to {targetLangName}
                    </label>
                    <textarea
                      id="new-translation-heading"
                      className="min-h-20 w-full min-w-0 resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-ink outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-50"
                      rows={3}
                      maxLength={500}
                      value={translation.heading}
                      onChange={event => setTranslation({ ...translation, heading: event.target.value })}
                      placeholder={`Enter heading / question in ${targetLangName}`}
                      aria-invalid={Boolean(fieldErrors.heading)}
                    />
                    {fieldErrors.heading && (
                      <small className="mt-1 block text-[10px] text-rose-700" role="alert">
                        {fieldErrors.heading}
                      </small>
                    )}
                  </div>
                </div>
              </div>

              {/* Submission Confirmation (only for QUESTION_SUBMISSION action): Original vs Translated */}
              {translationTarget.actionType === 'QUESTION_SUBMISSION' && (
                <div className="grid gap-2 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                      Submission confirmation message
                    </span>
                    <span className="text-[10px] text-slate-400">Max 2000 characters</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[10px] font-semibold text-slate-500 mb-1">
                        Original ({targetSourceLangName})
                      </span>
                      <div className="min-h-24 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 whitespace-pre-wrap select-all">
                        {targetSourceTranslation?.submissionConfirmation || <span className="italic text-slate-400">Not provided</span>}
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-brand-700 mb-1" htmlFor="new-translation-submission-confirmation">
                        Translate to {targetLangName} *
                      </label>
                      <textarea
                        id="new-translation-submission-confirmation"
                        className="min-h-24 w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-ink outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-50"
                        required
                        maxLength={2000}
                        rows={3}
                        value={translation.submissionConfirmation}
                        onChange={event =>
                          setTranslation({ ...translation, submissionConfirmation: event.target.value })
                        }
                        placeholder={`Enter confirmation message in ${targetLangName}`}
                        aria-invalid={Boolean(fieldErrors.submissionConfirmation)}
                      />
                      {fieldErrors.submissionConfirmation && (
                        <small className="mt-1 block text-[10px] text-rose-700" role="alert">
                          {fieldErrors.submissionConfirmation}
                        </small>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {error && (
                <p className="text-xs text-rose-700" role="alert">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  type="button"
                  onClick={() => setTranslationTarget(null)}
                >
                  Cancel
                </button>
                <button
                  className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50"
                  type="submit"
                  disabled={
                    busy ||
                    !translation.langCode ||
                    categoryTranslationBlocked ||
                    (translationMode === 'add' && translationTarget.translations.some(item => item.langCode === translation.langCode))
                  }
                >
                  {busy
                    ? 'Saving…'
                    : translationMode === 'edit'
                      ? 'Save translation'
                      : 'Add translation'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {roles.includes('SUPER_ADMIN') && viewingArticle && (
        <ContentTranslationsModal
          content={viewingArticle}
          languages={languages}
          categories={categories}
          allowedLanguageCodes={[effectiveSourceLanguageCode]}
          error={error}
          renderTranslationStatus={translation => {
            const nextStatus = translation.status === 'PUBLISHED' ? 'UNPUBLISHED' : 'PUBLISHED';
            return (
              <button
                className={`rounded-lg px-3 py-1.5 text-[10px] font-bold text-white hover:opacity-90 disabled:opacity-50 ${nextStatus === 'PUBLISHED' ? 'bg-emerald-700' : 'bg-amber-600'}`}
                type="button"
                disabled={busy}
                onClick={() =>
                  changeLeafArticleTranslationStatus(viewingArticle.id, translation)
                }
              >
                {nextStatus === 'PUBLISHED' ? 'Publish' : 'Unpublish'}
              </button>
            );
          }}
          renderTranslationActions={translation => (
            <div className="mt-3 flex flex-wrap gap-3 border-t border-slate-100 pt-3">
              <button
                className="text-[10px] font-bold text-indigo-700 hover:underline disabled:opacity-40"
                type="button"
                disabled={busy}
                onClick={() => {
                  setViewingArticle(null);
                  startArticleEdit(viewingArticle, translation.langCode);
                }}
              >
                Edit translation
              </button>
            </div>
          )}
          renderTranslationVisibility={translation => {
            const isHidden = hasUntranslatedAncestor(
              viewingArticle.categoryId,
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
          missingTranslationAction={(() => {
            const parentCat =
              categories.find(c => c.id === viewingArticle.categoryId) || selectedCategory;
            const eligibleLangs = activeLanguages.filter(
              l =>
                l.code !== effectiveSourceLanguageCode &&
                parentCat?.translations?.some(t => t.langCode === l.code) &&
                !viewingArticle.translations?.some(t => t.langCode === l.code)
            );
            if (!eligibleLangs.length) return null;
            return (
              <div className="rounded-xl border border-dashed border-indigo-200 p-4">
                <button
                  className="rounded-lg bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setViewingArticle(null);
                    startArticleCreation();
                  }}
                >
                  Translate
                </button>
              </div>
            );
          })()}
          onClose={() => {
            setViewingArticle(null);
            setError('');
          }}
        />
      )}
      </div>
    </div>
  );
}
