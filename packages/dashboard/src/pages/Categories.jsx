import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import DataTable from '../components/common/DataTable.jsx';
import Pagination from '../components/common/Pagination.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import BackIcon from '../components/common/BackIcon.jsx';
import ContentReviewModal from '../components/common/ContentReviewModal.jsx';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useApiResource, usePaginatedResource } from '../hooks/useApiResource.js';
import { FormField, TextAreaField } from '../components/forms/FormField.jsx';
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

function categoryLabel(category, langCode = 'en') {
  return (
    category.translations?.find(item => item.langCode === langCode)?.name ??
    category.translations?.find(item => item.langCode === 'en')?.name ??
    category.translations?.[0]?.name ??
    category.slug
  );
}

function categoryIdentifiers(categories) {
  const ordered = [...categories].sort(
    (first, second) =>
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
  const rootNumbers = new Map();
  const visited = new Set();
  const assignChildren = parent => {
    const siblings = childrenByParent.get(parent.id) ?? [];
    siblings.forEach((child, index) => {
      if (visited.has(child.id)) return;
      visited.add(child.id);
      identifiers.set(child.id, `${identifiers.get(parent.id)}.${index + 1}`);
      assignChildren(child);
    });
  };

  for (const root of ordered.filter(category => !category.parentCategoryId)) {
    const gender = root.targetGenders?.length === 1 ? root.targetGenders[0] : null;
    const prefix = gender === 'female' ? 'F' : gender === 'male' ? 'M' : '';
    const group = prefix || 'generic';
    const number = (rootNumbers.get(group) ?? 0) + 1;
    rootNumbers.set(group, number);
    identifiers.set(root.id, `${prefix}${number}`);
    visited.add(root.id);
    assignChildren(root);
  }

  return identifiers;
}

function editFormValues(category) {
  const firstTranslation = category.translations[0] ?? {
    langCode: 'en',
    name: '',
  };
  return {
    slug: category.slug,
    name: firstTranslation.name,
    heading: firstTranslation.heading ?? '',
    submissionConfirmation: firstTranslation.submissionConfirmation ?? '',
    langCode: firstTranslation.langCode,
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
  const categoryIds = categoryIdentifiers(categories);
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
        (isScopedTranslator || (canManageCategories && (selectedCategory?.articleCount ?? 0) > 0)),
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
  const [sourceLanguageCode, setSourceLanguageCode] = useState('en');
  const [targetLanguageCode, setTargetLanguageCode] = useState('');
  const [articleTranslationTarget, setArticleTranslationTarget] = useState(null);
  const [articleTranslationForm, setArticleTranslationForm] = useState({
    title: '',
    body: '',
    mediaUrl: '',
  });
  const [articleEditingTarget, setArticleEditingTarget] = useState(null);
  const [reviewingArticle, setReviewingArticle] = useState(null);
  const [articleCreationOpen, setArticleCreationOpen] = useState(false);
  const [articleCreationForm, setArticleCreationForm] = useState({
    langCode: 'en',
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
  const isSpecialActionPage = isAppDownloadPage || isQuestionSubmissionPage;
  const selectedTrail = categoryTrail(selectedCategory, categories);
  const visibleCategories = categoryId
    ? categories.filter(category => category.parentCategoryId === categoryId)
    : categories
        .filter(category => !category.parentCategoryId)
        .filter(category => {
          if (sexFilter === 'all') return true;
          return !category.targetGenders?.length || category.targetGenders.includes(sexFilter);
        });
  const languages = Array.isArray(languagesResource.data) ? languagesResource.data : [];
  const activeLanguages = languages.filter(language => language.isActive);
  const effectiveSourceLanguageCode = activeLanguages.some(
    language => language.code === sourceLanguageCode
  )
    ? sourceLanguageCode
    : (activeLanguages[0]?.code ?? '');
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
  const selectedViewTranslation = selectedCategory?.translations.find(
    item => item.langCode === viewTranslationLanguageCode
  );
  const categoryTranslations = translatedEntries(
    selectedCategory?.translations,
    selectedCategory?.sourceLangCode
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
    item => item.categoryId === selectedCategory?.id
  );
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
      langCode:
        parent?.sourceLangCode ??
        parent?.translations?.[0]?.langCode ??
        defaults.langCode ??
        activeLanguages[0]?.code ??
        'en',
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
        const currentTranslation = editing.translations.find(
          item => item.langCode === form.langCode
        );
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
          editing.slug !== form.slug ||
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
              slug: form.slug,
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
        if (categoryMutationApplied) {
          categoryMutationApplied = false;
          await resource.reload();
        }
        showSuccess('Category updated');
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

  function startArticleCreation() {
    const preferredLanguage = selectedCategoryLanguage;
    setArticleEditingTarget(null);
    setArticleCreationForm({
      langCode: activeLanguages.some(language => language.code === preferredLanguage)
        ? preferredLanguage
        : (activeLanguages[0]?.code ?? ''),
      title: '',
      body: '',
      mediaUrl: '',
    });
    setArticleCreationError('');
    setArticleCreationOpen(true);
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
        showSuccess('Article updated');
      } else {
        await apiRequest('/content', {
          method: 'POST',
          body: {
            categoryId: selectedCategory.id,
            contentType: 'ARTICLE',
            translations: [translationBody],
          },
        });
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

  function startArticleEdit(item) {
    const preferredLanguage = selectedCategory?.translations?.[0]?.langCode;
    const initialTranslation =
      item.translations?.find(entry => entry.langCode === preferredLanguage) ??
      item.translations?.[0];
    setArticleEditingTarget(item);
    setArticleCreationForm({
      langCode: initialTranslation?.langCode ?? activeLanguages[0]?.code ?? '',
      title: initialTranslation?.title ?? '',
      body: initialTranslation?.body ?? '',
      mediaUrl: initialTranslation?.mediaUrl ?? '',
    });
    setArticleCreationError('');
    setArticleCreationOpen(true);
  }

  async function deleteLeafArticle(item) {
    const title =
      item.translations?.find(entry => entry.langCode === effectiveSourceLanguageCode)?.title ??
      item.translations?.[0]?.title ??
      'Untitled article';
    if (!window.confirm(`Delete article “${title}” and all of its translations?`)) return;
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
      setReviewingArticle(null);
      setError('');
      await articleResource.reload();
      showSuccess(status === 'PUBLISHED' ? 'Article published' : 'Article unpublished');
    } catch (statusError) {
      setError(statusError.message);
    } finally {
      setBusy(false);
    }
  }

  function startEdit(category) {
    setEditing(category);
    setForm(constrainTargetsToParent(editFormValues(category), category.parentCategoryId ?? ''));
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
      setReviewingArticle(null);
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
    const siblings = categories
      .filter(item => (item.parentCategoryId ?? null) === parentCategoryId)
      .sort(
        (first, second) =>
          (first.sortOrder ?? 0) - (second.sortOrder ?? 0) ||
          first.slug.localeCompare(second.slug) ||
          first.id.localeCompare(second.id)
      );
    const categoryIndex = siblings.findIndex(item => item.id === category.id);
    const targetIndex = siblings.findIndex(item => item.id === targetCategory.id);
    if (categoryIndex < 0 || targetIndex < 0 || categoryIndex === targetIndex) return;
    [siblings[categoryIndex], siblings[targetIndex]] = [
      siblings[targetIndex],
      siblings[categoryIndex],
    ];

    setBusy(true);
    setError('');
    try {
      await apiRequest('/categories/reorder', {
        method: 'PUT',
        body: {
          parentCategoryId,
          categoryIds: siblings.map(item => item.id),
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
      showSuccess('Category deleted');
      if (category.id === categoryId) {
        navigate(
          category.parentCategoryId ? `/categories/${category.parentCategoryId}` : '/categories'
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
    const language = activeLanguages.find(
      item => !category.translations.some(translationItem => translationItem.langCode === item.code)
    );
    setTranslationMode('add');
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
        `Delete this unpublished ${translationItem.langCode.toUpperCase()} translation?`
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
    setEditing(null);
    setError('');
    setFieldErrors({});
    setFormOpen(true);
    setFormScrollRequest(value => value + 1);
    setForm({
      ...createFormValues(topic.id, {
        langCode: form.langCode || activeLanguages[0]?.code || 'en',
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
    setFormScrollRequest(value => value + 1);
    setForm(
      createFormValues('', {
        targetGenders: sexFilter !== 'all' ? [sexFilter] : [],
      })
    );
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
      render: category => (
        <Link
          className="-mx-3 -my-3 block px-3 py-3 text-black"
          style={{ paddingLeft: 0 }}
          to={`/categories/${category.id}`}
        >
          <span className="flex text-xs font-normal">
            {canManageCategories && (
              <span className="mr-1.5 shrink-0 font-semibold text-slate-500">
                {categoryIds.get(category.id)}
              </span>
            )}
            <span className="hover:underline">
              {isScopedTranslator
                ? categoryLabel(category, effectiveSourceLanguageCode)
                : category.slug}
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
      ),
    },
    {
      key: 'translations',
      label: 'Translations',
      render: category => (
        <span className="text-xs text-slate-600">
          {translationCount(category.translations, category.sourceLangCode)}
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
                className={`inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-500 ${drag.dragEnabled && !busy ? 'cursor-grab active:cursor-grabbing hover:bg-slate-50' : 'cursor-not-allowed opacity-40'}`}
                draggable={drag.dragEnabled && !busy}
                title="Drag to reorder"
                aria-label={`Drag ${categoryLabel(category)} to reorder`}
                onDragStart={drag.onDragStart}
                onDragEnd={drag.onDragEnd}
              >
                <img className="h-4 w-4 dark:invert" src="/drag-vertical-svgrepo-com.svg" alt="" aria-hidden="true" />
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
              {effectiveTargetLanguageCode.toUpperCase()} · {target?.status ?? 'Not started'}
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
                : `Add ${effectiveTargetLanguageCode.toUpperCase()} translation`}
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
              {translationCount(item.translations, item.sourceLangCode)} translation
              {translationCount(item.translations, item.sourceLangCode) === 1 ? '' : 's'}
            </span>
          </>
        );
      },
    },
    {
      key: 'status',
      label: 'Status',
      render: item => <StatusBadge status={item.status} />,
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
                setReviewingArticle(item);
              }}
            >
              Review
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1">
          {selectedCategory && (
            <div className="mb-1 flex items-center justify-between gap-3">
              <button
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-slate-100"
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
              {canManageCategories && selectedCategoryLanguage && (
                <span
                  className="ml-auto rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                  title="Working language for this topic and its child topics"
                  aria-label={`Working language: ${languages.find(language => language.code === selectedCategoryLanguage)?.name ?? selectedCategoryLanguage}`}
                >
                  {languages.find(language => language.code === selectedCategoryLanguage)?.name ??
                    selectedCategoryLanguage}
                </span>
              )}
            </div>
          )}
          <h1 className="m-0 font-serif text-3xl font-medium text-ink">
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
          {selectedCategory && (
            <nav
              className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5"
              aria-label="Topic hierarchy"
            >
              <p className="mb-1 text-[9px] font-bold uppercase tracking-wide text-slate-400">
                Topic location
              </p>
              {selectedTrail.length === 1 ? (
                <p className="m-0 text-xs font-normal text-black">
                  Root topic/category ·{' '}
                  {categoryLabel(selectedCategory, effectiveSourceLanguageCode)}
                </p>
              ) : (
                <ol className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 p-0 text-xs">
                  {selectedTrail.map((topic, index) => (
                    <li className="flex items-center gap-2" key={topic.id}>
                      {index > 0 && (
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
                          {index === 0
                            ? `Root category: ${categoryLabel(topic, effectiveSourceLanguageCode)}`
                            : categoryLabel(topic, effectiveSourceLanguageCode)}
                        </Link>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </nav>
          )}
        </div>
        {!selectedCategory && canManageCategories && (
          <button
            className="inline-flex min-h-10 items-center rounded-lg bg-brand-600 px-4 text-xs font-bold text-white hover:bg-brand-700"
            type="button"
            onClick={startRootTopic}
          >
            ＋ Root topic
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
                  {language.name} ({language.code})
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
                  {language.name} ({language.code})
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
        <section className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-4">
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
          {canManageCategories && selectedCategory.actionType === 'TOPIC' && (
            <label className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(selectedCategory.showAppDownload)}
                disabled={busy}
                onChange={event =>
                  toggleCategoryAppDownload(selectedCategory, event.target.checked)
                }
              />
              Enable App Download
            </label>
          )}
          {canManageCategories &&
            selectedCategory.actionType === 'TOPIC' &&
            hasQuestionSubmissionTopicChild && (
            <label className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(selectedCategory.showQuestionSubmission)}
                disabled={busy}
                onChange={event =>
                  toggleCategoryQuestionSubmission(selectedCategory, event.target.checked)
                }
              />
              Enable Questions
            </label>
          )}
          {canManageCategories &&
            !isSpecialActionPage &&
            !selectedCategory.subcategories?.length &&
            !selectedCategory.articleCount && (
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
                ? `Edit ${effectiveTargetLanguageCode.toUpperCase()} translation`
                : `Add ${effectiveTargetLanguageCode.toUpperCase()} translation`}
            </button>
          )}
          {isScopedTranslator && !selectedSourceTranslation && (
            <p className="m-0 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              This topic has no {effectiveSourceLanguageCode.toUpperCase()} source translation, so
              there is no source text to translate here.
            </p>
          )}
          {canManageCategories && (
            <button
              className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
              type="button"
              disabled={busy}
              onClick={() => deleteCategory(selectedCategory)}
            >
              Delete topic
            </button>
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
              {articleEditingTarget ? 'Edit article' : 'Create article'}
            </h2>
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
              {languages.find(language => language.code === articleCreationForm.langCode)?.name ??
                articleCreationForm.langCode}
              {articleCreationForm.langCode ? ` (${articleCreationForm.langCode})` : ''}
            </span>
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
                {busy ? 'Saving…' : articleEditingTarget ? 'Save changes' : 'Create draft'}
              </button>
            </div>
          </form>
        </section>
      )}

      {roles.includes('SUPER_ADMIN') && selectedCategory && (
        <div className="space-y-3">
          <label className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700">
            <input
              className="h-4 w-4 accent-brand-600"
              type="checkbox"
              checked={showCategoryTranslation}
              onChange={event => setShowCategoryTranslation(event.target.checked)}
            />
            See translation
          </label>
          {showCategoryTranslation && (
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
                          {language?.name ?? item.langCode} ({item.langCode})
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
              {!selectedViewTranslation && (
                <p className="mb-0 mt-4 rounded-lg bg-slate-50 p-4 text-xs text-slate-500">
                  Select a language with an available translation to view it.
                </p>
              )}
            </section>
          )}
        </div>
      )}

      {(error ||
        resource.error ||
        languagesResource.error ||
        ageGroupsResource.error ||
        religionsResource.error ||
        articleResource.error) && (
        <div
          className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
          role="alert"
        >
          <span>
            {error ||
              resource.error?.message ||
              languagesResource.error?.message ||
              ageGroupsResource.error?.message ||
              religionsResource.error?.message ||
              articleResource.error?.message}
          </span>
          {(resource.error ||
            languagesResource.error ||
            ageGroupsResource.error ||
            religionsResource.error ||
            articleResource.error) && (
            <button
              className="font-bold text-brand-700"
              type="button"
              onClick={() => {
                resource.reload().catch(() => {});
                articleResource.reload().catch(() => {});
              }}
            >
              Retry
            </button>
          )}
        </div>
      )}

      {(!categoryId ||
        (selectedCategory &&
          !isSpecialActionPage &&
          (visibleCategories.length > 0 || !selectedCategory.articleCount))) && (
        <section className="rounded-xl border border-slate-200 bg-white p-3 sm:p-5">
          {!categoryId && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-700">Filter by sex:</span>
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-medium">
                  <button
                    type="button"
                    className={`rounded-md px-3 py-1.5 transition-colors ${
                      sexFilter === 'male'
                        ? 'bg-white font-bold text-brand-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    onClick={() => setSexFilter('male')}
                  >
                    Male
                  </button>
                  <button
                    type="button"
                    className={`rounded-md px-3 py-1.5 transition-colors ${
                      sexFilter === 'female'
                        ? 'bg-white font-bold text-brand-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    onClick={() => setSexFilter('female')}
                  >
                    Female
                  </button>
                  <button
                    type="button"
                    className={`rounded-md px-3 py-1.5 transition-colors ${
                      sexFilter === 'all'
                        ? 'bg-white font-bold text-brand-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    onClick={() => setSexFilter('all')}
                  >
                    All
                  </button>
                </div>
              </div>
              <span className="text-[11px] text-slate-500">
                Showing {visibleCategories.length} {visibleCategories.length === 1 ? 'topic' : 'topics'}
              </span>
            </div>
          )}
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
              onDrop: category => {
                const draggedCategory = categories.find(item => item.id === draggedCategoryId);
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
      )}
      {canManageCategories &&
        selectedCategory &&
        !isSpecialActionPage &&
        !selectedCategory.subcategories?.length &&
        selectedCategory.articleCount > 0 && (
          <section className="rounded-xl border border-indigo-100 bg-white p-3 sm:p-5">
            <div className="mb-3">
              <h2 className="mb-1 mt-0 font-serif text-xl font-medium text-slate-700">Articles</h2>
            </div>
            {!(articleResource.error && managedArticleItems.length === 0) && (
              <DataTable
                columns={managedArticleColumns}
                rows={managedArticleItems}
                loading={articleResource.loading}
                emptyTitle="No articles found"
                emptyDescription="This topic has no article content."
              />
            )}
            {!articleResource.loading && !articleResource.error && (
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
              {editing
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
                required
                maxLength={100}
                placeholder="maternal-health"
                title="Optional identifier for this topic. It can use any language and may be reused by other topics."
                error={fieldErrors.slug}
              />
              {!form.parentCategoryId && (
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
                        {language.name} ({language.code}){language.isActive ? '' : ' — inactive'}
                      </option>
                    ))}
                  </select>
                </FormField>
              )}
              <FormField
                id="category-name"
                label="Display name"
                className="self-start"
                value={form.name}
                onChange={event => setForm({ ...form, name: event.target.value })}
                required
                maxLength={150}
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
                    : editing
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
              {effectiveTargetLanguageCode.toUpperCase()} article translation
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
            className={`max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border bg-white p-6 shadow-2xl ${Object.keys(fieldErrors).length ? 'border-rose-400 ring-2 ring-rose-100' : 'border-transparent'}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="translation-title"
          >
            <h2 id="translation-title" className="mb-4 mt-0 font-serif text-xl font-medium">
              {translationMode === 'edit' ? 'Edit' : 'Add'} {translation.langCode.toUpperCase()}{' '}
              translation for {translationTarget.slug}
            </h2>
            {hasUntranslatedAncestor(translationTarget.id, translation.langCode, categories) && (
              <p
                className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900"
                role="status"
              >
                {HIDDEN_TRANSLATION_MESSAGE}
              </p>
            )}
            <form className="grid gap-4" onSubmit={saveTranslation}>
              {isScopedTranslator ? (
                <div className="grid gap-3 rounded-lg border border-indigo-100 bg-indigo-50 p-3 text-xs text-slate-700">
                  <strong className="block">
                    Source ·{' '}
                    {languages.find(language => language.code === effectiveSourceLanguageCode)
                      ?.name ?? effectiveSourceLanguageCode}
                  </strong>
                  <dl className="m-0 grid gap-2">
                    <div>
                      <dt className="font-semibold">Display name</dt>
                      <dd className="m-0 mt-0.5 whitespace-pre-wrap">
                        {translationSource?.name || 'Not provided'}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold">Heading / question</dt>
                      <dd className="m-0 mt-0.5 whitespace-pre-wrap">
                        {translationSource?.heading || 'Not provided'}
                      </dd>
                    </div>
                  </dl>
                  <div className="border-t border-indigo-200 pt-2">
                    <strong className="block">Category action · shared across languages</strong>
                    {translationTarget.actionType === 'APP_DOWNLOAD' && (
                      <p className="mb-0 mt-1">Show app button</p>
                    )}
                    {translationTarget.actionType === 'QUESTION_SUBMISSION' && (
                      <p className="mb-0 mt-1">Show question / idea submission option</p>
                    )}
                    {translationTarget.actionType === 'TOPIC' && (
                      <p className="mb-0 mt-1 text-slate-500">No special action</p>
                    )}
                  </div>
                  <p className="m-0 border-t border-indigo-200 pt-2 text-[10px] text-slate-600">
                    Translation target:{' '}
                    {languages.find(language => language.code === translation.langCode)?.name ??
                      translation.langCode}{' '}
                    ({translation.langCode})
                  </p>
                </div>
              ) : (
                <label className="grid gap-1.5 text-[11px] font-bold text-slate-700">
                  Language
                  <select
                    className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs"
                    aria-invalid={Boolean(fieldErrors.langCode)}
                    value={translation.langCode}
                    onChange={event => {
                      setFieldErrors({ ...fieldErrors, langCode: undefined });
                      setTranslation({ ...translation, langCode: event.target.value });
                    }}
                  >
                    {activeLanguages
                      .filter(
                        language =>
                          !translationTarget.translations.some(
                            item => item.langCode === language.code
                          )
                      )
                      .map(language => (
                        <option value={language.code} key={language.code}>
                          {language.name} ({language.code})
                        </option>
                      ))}
                  </select>
                  {fieldErrors.langCode && (
                    <small className="text-[10px] font-normal text-rose-700" role="alert">
                      {fieldErrors.langCode}
                    </small>
                  )}
                </label>
              )}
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
                error={fieldErrors.heading}
              >
                <textarea
                  className="min-h-10 w-full min-w-0 resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-ink outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-50"
                  id="new-translation-heading"
                  rows={1}
                  maxLength={500}
                  value={translation.heading}
                  onChange={event =>
                    setTranslation({ ...translation, heading: event.target.value })
                  }
                  aria-invalid={Boolean(fieldErrors.heading)}
                />
              </FormField>
              {translationTarget.actionType === 'QUESTION_SUBMISSION' && (
                <FormField
                  id="new-translation-submission-confirmation"
                  label="Message shown after a question or idea is submitted"
                  error={fieldErrors.submissionConfirmation}
                >
                  <textarea
                    className="min-h-20 w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-ink outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-50"
                    id="new-translation-submission-confirmation"
                    required
                    maxLength={2000}
                    rows={3}
                    value={translation.submissionConfirmation}
                    onChange={event =>
                      setTranslation({ ...translation, submissionConfirmation: event.target.value })
                    }
                    aria-invalid={Boolean(fieldErrors.submissionConfirmation)}
                  />
                </FormField>
              )}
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
                    !translation.langCode ||
                    categoryTranslationBlocked ||
                    (translationMode === 'add' &&
                      !isScopedTranslator &&
                      activeLanguages.every(language =>
                        translationTarget.translations.some(item => item.langCode === language.code)
                      ))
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
      {roles.includes('SUPER_ADMIN') && reviewingArticle && (
        <ContentReviewModal
          content={reviewingArticle}
          busy={busy}
          error={error}
          renderTranslationVisibility={translation =>
            hasUntranslatedAncestor(
              reviewingArticle.categoryId,
              translation.langCode,
              categories,
              true
            ) ? (
              <p
                className="mb-0 mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900"
                role="status"
              >
                {HIDDEN_TRANSLATION_MESSAGE}
              </p>
            ) : null
          }
          onClose={() => {
            setReviewingArticle(null);
            setError('');
          }}
          onStatusChange={updateLeafArticleStatus}
        />
      )}
    </div>
  );
}
