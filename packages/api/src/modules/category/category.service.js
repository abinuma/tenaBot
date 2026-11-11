import { AuthorizationError, ConflictError, NotFoundError, ValidationError } from '../../utils/apiError.js';
import auditService from '../audit/audit.service.js';
import categoryRepository from './category.repository.js';

function toLocalizedCategory(category) {
  const [translation] = category.translations;
  return {
    id: category.id,
    slug: category.slug,
    parentCategoryId: category.parentCategoryId,
    actionType: category.actionType,
    showAppDownload: category.showAppDownload,
    showQuestionSubmission: category.showQuestionSubmission,
    targetAgeGroups: category.targetAgeGroups,
    targetGenders: category.targetGenders,
    targetReligions: category.targetReligions,
    ...translation,
  };
}

export class CategoryService {
  async listLocalized(langCode, telegramChatId) {
    await this.requireActiveLanguage(langCode);
    const categories = await categoryRepository.findActiveLocalized(langCode);
    if (!telegramChatId) return categories.map(toLocalizedCategory);

    const user = await categoryRepository.findProfileByTelegramChatId(telegramChatId);
    if (!user) throw new NotFoundError('User not found.');
    const profile = user.profile ?? {};
    const matchesAudience = category =>
      (!category.targetAgeGroups?.length || category.targetAgeGroups.includes(profile.age)) &&
      (!category.targetGenders?.length || category.targetGenders.includes(profile.gender)) &&
      (!category.targetReligions?.length || category.targetReligions.includes(profile.religion));

    const matchingIds = new Set(
      categories.filter(matchesAudience).map(category => category.id)
    );
    const byId = new Map(categories.map(category => [category.id, category]));
    // Keep ancestors of matching descendants so the bot can always navigate to
    // every topic available to this profile. Non-matching siblings remain hidden.
    for (const id of [...matchingIds]) {
      let parentId = byId.get(id)?.parentCategoryId;
      while (parentId && !matchingIds.has(parentId)) {
        matchingIds.add(parentId);
        parentId = byId.get(parentId)?.parentCategoryId;
      }
    }

    return categories
      .filter(category => matchingIds.has(category.id))
      .map(toLocalizedCategory);
  }

  async list() {
    return categoryRepository.findMany();
  }

  async get(id) {
    return this.requireCategory(id);
  }

  async reorder(parentCategoryId, categoryIds, actorId, langCode) {
    const updated = await categoryRepository.reorderSiblings(parentCategoryId, categoryIds, langCode);
    if (!updated) {
      throw new ValidationError('The submitted categories must include every sibling topic exactly once.');
    }
    await auditService.log(actorId, 'CATEGORY_ORDER_UPDATED', 'Category', parentCategoryId ?? 'root', {
      parentCategoryId,
      categoryIds,
      langCode,
    });
    return { parentCategoryId, categoryIds, langCode };
  }

  async create(data, actorId) {
    if (data.showQuestionSubmission) {
      throw new ValidationError('Enable question/idea submission after adding child topics.', [
        { field: 'showQuestionSubmission', message: 'This option requires an existing child topic.' },
      ]);
    }
    if (data.actionType === 'QUESTION_SUBMISSION') {
      data.translations.forEach((item, index) => {
        if (!item.submissionConfirmation?.trim()) {
          throw new ValidationError('Add a submission confirmation message for each language.', [
            { field: `translations.${index}.submissionConfirmation`, message: 'Enter the message shown after a question or idea is submitted.' },
          ]);
        }
      });
    }
    let parent = null;
    if (data.parentCategoryId) {
      parent = await this.requireCategory(data.parentCategoryId);
      if (parent.actionType !== 'TOPIC') {
        throw new ValidationError('Special actions cannot contain child topics.');
      }
      if (await categoryRepository.hasArticleContent(parent.id)) {
        throw new ConflictError('Delete the article assigned to this topic before adding child topics.');
      }
      if (data.actionType === 'APP_DOWNLOAD') {
        await this.requireNoAppDownloadChild(data.parentCategoryId);
      }
      if (data.actionType === 'QUESTION_SUBMISSION') {
        await this.requireQuestionSubmissionPlacement(parent.id);
        await this.requireNoQuestionSubmissionChild(data.parentCategoryId);
      }
    } else if (data.actionType === 'QUESTION_SUBMISSION') {
      throw new ValidationError('Question/idea options must be placed under a parent topic.', [
        { field: 'parentCategoryId', message: 'Choose a parent topic for this action.' },
      ]);
    }
    this.requireAudienceWithinParent(data, parent);
    await this.requireActiveLanguages(data.translations.map(({ langCode }) => langCode));
    await this.requireActiveTargetOptions(data, parent ?? {});
    try {
      const category = await categoryRepository.create(data);
      await auditService.log(actorId, 'CATEGORY_CREATED', 'Category', category.id, {
        slug: category.slug,
        parentCategoryId: category.parentCategoryId,
        translationLanguages: category.translations.map(({ langCode }) => langCode),
      });
      return category;
    } catch (err) {
      if (err?.code === 'P2002') {
        if (data.actionType === 'APP_DOWNLOAD' && data.parentCategoryId) {
          throw new ConflictError('This topic already has an app download option.', [
            { field: 'actionType', message: 'Only one app download option is allowed under each topic.' },
          ]);
        }
        if (data.actionType === 'QUESTION_SUBMISSION' && data.parentCategoryId) {
          throw new ConflictError('This topic already has a question/idea option.', [
            { field: 'actionType', message: 'Only one question/idea option is allowed under each topic.' },
          ]);
        }
        throw new ConflictError('This category conflicts with an existing record.');
      }
      throw err;
    }
  }

  async update(id, data, actorId) {
    const existing = await this.requireCategory(id);
    if (data.showQuestionSubmission && existing.actionType !== 'TOPIC') {
      throw new ValidationError('Question/idea submission can only be enabled on a topic.', [
        { field: 'showQuestionSubmission', message: 'Choose a regular topic.' },
      ]);
    }
    if (data.showQuestionSubmission && !(await categoryRepository.hasTopicChild(id))) {
      throw new ValidationError('Add a child topic before enabling question/idea submission.', [
        { field: 'showQuestionSubmission', message: 'This option appears alongside child topics.' },
      ]);
    }
    const requestedActionType = data.actionType ?? existing.actionType;
    if (requestedActionType === 'QUESTION_SUBMISSION'
      && existing.actionType !== 'QUESTION_SUBMISSION'
      && !existing.translations?.some(item => item.submissionConfirmation?.trim())) {
      throw new ValidationError('Add a submission confirmation message before enabling this option.', [
        { field: 'submissionConfirmation', message: 'Enter the message shown after a question or idea is submitted.' },
      ]);
    }
    if (requestedActionType !== 'TOPIC') {
      if (await categoryRepository.hasSubcategories(id)) {
        throw new ConflictError('A topic with child topics cannot be changed to a special action.');
      }
      if (await categoryRepository.hasContent(id)) {
        throw new ConflictError('A topic with articles cannot be changed to a special action.');
      }
    }
    const resultingParentId = data.parentCategoryId === undefined
      ? existing.parentCategoryId
      : data.parentCategoryId;
    let parent = null;
    if (resultingParentId) {
      if (resultingParentId === id) throw new ValidationError('A topic cannot be its own subtopic parent.');
      parent = await this.requireCategory(resultingParentId);
      if (parent.actionType !== 'TOPIC') {
        throw new ValidationError('Special actions cannot contain child topics.');
      }
      if (await categoryRepository.hasArticleContent(parent.id)) {
        throw new ConflictError('Delete the article assigned to this topic before moving child topics here.');
      }
    }
    if (data.parentCategoryId) {
      const hierarchy = await categoryRepository.findHierarchyIds();
      const parentById = new Map(hierarchy.map(category => [category.id, category.parentCategoryId]));
      for (let parentId = data.parentCategoryId; parentId; parentId = parentById.get(parentId)) {
        if (parentId === id) throw new ValidationError('A topic cannot be moved below one of its own descendants.');
      }
    }
    await this.requireActiveTargetOptions(data, {
      targetAgeGroups: [...new Set([...(existing.targetAgeGroups ?? []), ...(parent?.targetAgeGroups ?? [])])],
      targetReligions: [...new Set([...(existing.targetReligions ?? []), ...(parent?.targetReligions ?? [])])],
    });
    this.requireAudienceWithinParent(data, parent, existing);
    const resultingActionType = data.actionType ?? existing.actionType;
    if (resultingActionType === 'QUESTION_SUBMISSION') {
      if (!resultingParentId) {
        throw new ValidationError('Question/idea options must be placed under a parent topic.', [
          { field: 'parentCategoryId', message: 'Choose a parent topic for this action.' },
        ]);
      }
      const actionParent = parent ?? await this.requireCategory(resultingParentId);
      await this.requireQuestionSubmissionPlacement(actionParent.id, id);
      await this.requireNoQuestionSubmissionChild(actionParent.id, id);
    }
    if (
      resultingParentId &&
      resultingActionType === 'APP_DOWNLOAD' &&
      (data.actionType === 'APP_DOWNLOAD' || data.parentCategoryId !== undefined)
    ) {
      await this.requireNoAppDownloadChild(resultingParentId, id);
    }
    const updateData = Object.fromEntries(
      Object.entries(data).filter(([, value]) => value !== undefined)
    );
    try {
      const category = await categoryRepository.update(id, updateData);
      await auditService.log(actorId, 'CATEGORY_UPDATED', 'Category', category.id, {
        changedFields: Object.keys(updateData),
      });
      return category;
    } catch (err) {
      if (err?.code === 'P2002') {
        if (resultingActionType === 'APP_DOWNLOAD' && resultingParentId) {
          throw new ConflictError('This topic already has an app download option.', [
            { field: 'actionType', message: 'Only one app download option is allowed under each topic.' },
          ]);
        }
        if (resultingActionType === 'QUESTION_SUBMISSION' && resultingParentId) {
          throw new ConflictError('This topic already has a question/idea option.', [
            { field: 'actionType', message: 'Only one question/idea option is allowed under each topic.' },
          ]);
        }
        throw new ConflictError('This category conflicts with an existing record.');
      }
      throw err;
    }
  }

  async remove(id, actorId) {
    const category = await this.requireCategory(id);
    if (await categoryRepository.hasSubcategories(id)) {
      throw new ConflictError('Topics with subtopics cannot be deleted. Delete their subtopics first.');
    }
    try {
      await categoryRepository.delete(id);
      await auditService.log(actorId, 'CATEGORY_DELETED', 'Category', id, { slug: category.slug });
    } catch (err) {
      if (err?.code === 'P2003') {
        throw new ConflictError('Categories with content cannot be deleted. Deactivate the category instead.');
      }
      throw err;
    }
  }

  async createTranslation(id, data, staff) {
    await this.requireTranslatorLanguage(staff, data.langCode);
    const category = await this.requireCategory(id);
    if (category.actionType === 'QUESTION_SUBMISSION' && !data.submissionConfirmation?.trim()) {
      throw new ValidationError('Add a submission confirmation message for this language.', [
        { field: 'submissionConfirmation', message: 'Enter the message shown after a question or idea is submitted.' },
      ]);
    }
    await this.requireActiveLanguage(data.langCode);
    try {
      const translation = await categoryRepository.createTranslation(id, data);
      await auditService.log(staff.id, 'CATEGORY_TRANSLATION_CREATED', 'Category', id, {
        langCode: translation.langCode,
      });
      return translation;
    } catch (err) {
      if (err?.code === 'P2002') {
        throw new ConflictError('This category already has a translation for that language.');
      }
      throw err;
    }
  }

  async updateTranslation(id, langCode, data, staff) {
    await this.requireTranslatorLanguage(staff, langCode);
    const category = await this.requireCategory(id);
    if (category.actionType === 'QUESTION_SUBMISSION'
      && Object.hasOwn(data, 'submissionConfirmation')
      && !data.submissionConfirmation?.trim()) {
      throw new ValidationError('Add a submission confirmation message for this language.', [
        { field: 'submissionConfirmation', message: 'Enter the message shown after a question or idea is submitted.' },
      ]);
    }
    try {
      const translation = await categoryRepository.updateTranslation(id, langCode, data);
      await auditService.log(staff.id, 'CATEGORY_TRANSLATION_UPDATED', 'Category', id, {
        langCode,
        changedFields: Object.keys(data),
      });
      return translation;
    } catch (err) {
      if (err?.code === 'P2025') throw new NotFoundError('Category translation not found.');
      throw err;
    }
  }

  async removeTranslation(id, langCode, actorId) {
    const category = await this.requireCategory(id);
    if (await categoryRepository.hasSubcategoriesInLanguage(id, langCode)) {
      throw new ConflictError(
        'Topics with subtopics in this language cannot be deleted. Delete their subtopics first.'
      );
    }
    try {
      await categoryRepository.deleteTranslation(id, langCode);
      await auditService.log(actorId, 'CATEGORY_TRANSLATION_DELETED', 'Category', id, { langCode });

      if (category.sourceLangCode === langCode) {
        const remaining = (category.translations ?? []).filter(t => t.langCode !== langCode);
        await categoryRepository.update(id, {
          sourceLangCode: remaining[0]?.langCode ?? null,
        });
      }
    } catch (err) {
      if (err?.code === 'P2025') throw new NotFoundError('Category translation not found.');
      throw err;
    }
  }

  async requireCategory(id) {
    const category = await categoryRepository.findById(id);
    if (!category) throw new NotFoundError('Category not found.');
    return category;
  }

  async requireActiveLanguages(codes) {
    await Promise.all(codes.map(code => this.requireActiveLanguage(code)));
  }

  async requireActiveTargetOptions(data, existing = {}) {
    const requested = [
      ['AGE_GROUP', data.targetAgeGroups, existing.targetAgeGroups ?? []],
      ['RELIGION', data.targetReligions, existing.targetReligions ?? []],
    ];
    for (const [type, codes, currentCodes] of requested) {
      if (!codes) continue;
      const newlySelected = codes.filter(code => !currentCodes.includes(code));
      const activeCodes = await categoryRepository.activeProfileOptionCodes(type, newlySelected);
      if (activeCodes.length !== newlySelected.length) {
        const field = type === 'AGE_GROUP' ? 'targetAgeGroups' : 'targetReligions';
        throw new ValidationError(`${field} must reference active profile options.`, [
          { field, message: 'Inactive or unknown options cannot be newly selected.' },
        ]);
      }
    }
  }

  requireAudienceWithinParent(data, parent, existing = {}) {
    if (!parent) return;

    const dimensions = [
      ['targetAgeGroups', 'targetAgeGroups', 'age groups', true],
      ['targetGenders', 'targetGenders', 'genders', false],
      ['targetReligions', 'targetReligions', 'religions', true],
    ];
    const errors = [];
    for (const [field, parentField, label, fixed] of dimensions) {
      const childValues = data[field] ?? existing[field] ?? [];
      const parentValues = parent[parentField] ?? [];
      const matchesParentExactly =
        childValues.length === parentValues.length &&
        parentValues.every(value => childValues.includes(value));
      const broadensParent =
        parentValues.length > 0 &&
        (childValues.length === 0 || childValues.some(value => !parentValues.includes(value)));
      const mustMatchParentExactly =
        fixed &&
        (data[field] !== undefined || data.parentCategoryId !== undefined) &&
        !matchesParentExactly;
      if (mustMatchParentExactly || (!fixed && broadensParent)) {
        errors.push({
          field,
          message: fixed
            ? `A child topic must use exactly the ${label} configured on its parent.`
            : `A child topic can only include ${label} allowed by its parent.`,
        });
      }
    }
    if (errors.length) {
      throw new ValidationError('A child topic cannot broaden its parent’s audience.', errors);
    }
  }

  async requireActiveLanguage(code) {
    if (!(await categoryRepository.isLanguageActive(code))) {
      throw new ValidationError('Language code must reference an active language.', [
        { field: 'langCode', message: `Unsupported or inactive language code: ${code}` },
      ]);
    }
  }

  async requireTranslatorLanguage(staff, langCode) {
    if (!staff.roles.includes('TRANSLATOR') || staff.roles.includes('SUPER_ADMIN')) return;
    if (!staff.translatorLanguages.includes(langCode)) {
      throw new AuthorizationError('You are not assigned to translate into this language.');
    }
    await this.requireActiveLanguage(langCode);
  }

  async requireNoAppDownloadChild(parentCategoryId, excludeCategoryId) {
    if (await categoryRepository.hasAppDownloadChild(parentCategoryId, excludeCategoryId)) {
      throw new ConflictError('This topic already has an app download option.', [
        { field: 'actionType', message: 'Only one app download option is allowed under each topic.' },
      ]);
    }
  }

  async requireQuestionSubmissionPlacement(parentCategoryId, excludeCategoryId) {
    const children = await categoryRepository.findChildren(parentCategoryId);
    const topicChildren = children.filter(child => child.id !== excludeCategoryId);
    if (topicChildren.length === 0) {
      throw new ValidationError('Add leaf topics before adding the question/idea option.', [
        { field: 'actionType', message: 'This option must appear alongside at least one child topic.' },
      ]);
    }
  }

  async requireNoQuestionSubmissionChild(parentCategoryId, excludeCategoryId) {
    if (await categoryRepository.hasQuestionSubmissionChild(parentCategoryId, excludeCategoryId)) {
      throw new ConflictError('This topic already has a question/idea option.', [
        { field: 'actionType', message: 'Only one question/idea option is allowed under each topic.' },
      ]);
    }
  }
}

export default new CategoryService();
