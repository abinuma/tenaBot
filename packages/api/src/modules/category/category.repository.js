import db from '../../config/database.js';

const TRANSLATION_SELECTION = Object.freeze({
  id: true,
  langCode: true,
  name: true,
  heading: true,
  submissionConfirmation: true,
  createdAt: true,
  updatedAt: true,
});

const CATEGORY_SELECTION = Object.freeze({
  id: true,
  slug: true,
  parentCategoryId: true,
  sourceLangCode: true,
  sortOrder: true,
  parent: { select: { id: true, slug: true } },
  subcategories: { select: { id: true, slug: true } },
  isActive: true,
  showAppDownload: true,
  showQuestionSubmission: true,
  actionType: true,
  targetAgeGroups: true,
  targetGenders: true,
  targetReligions: true,
  createdAt: true,
  updatedAt: true,
  translations: { select: TRANSLATION_SELECTION, orderBy: { langCode: 'asc' } },
  _count: { select: { contents: { where: { contentType: 'ARTICLE' } } } },
});

function exposeArticleCount(category) {
  if (!category) return category;
  const { _count, ...data } = category;
  return { ...data, articleCount: _count?.contents ?? 0 };
}

export class CategoryRepository {
  async findActiveLocalized(langCode) {
    return db.category.findMany({
      where: { isActive: true, translations: { some: { langCode } } },
      select: {
        id: true,
        slug: true,
        parentCategoryId: true,
        sortOrder: true,
        actionType: true,
        showAppDownload: true,
        showQuestionSubmission: true,
        targetGenders: true,
        targetAgeGroups: true,
        targetReligions: true,
        translations: {
          where: { langCode },
          select: { name: true, heading: true, submissionConfirmation: true },
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { slug: 'asc' }, { id: 'asc' }],
    });
  }

  async findMany() {
    const categories = await db.category.findMany({
      select: CATEGORY_SELECTION,
      orderBy: [{ parentCategoryId: 'asc' }, { sortOrder: 'asc' }, { slug: 'asc' }, { id: 'asc' }],
    });
    return categories.map(exposeArticleCount);
  }

  async findById(id) {
    return db.category.findUnique({ where: { id }, select: CATEGORY_SELECTION });
  }

  async create(data) {
    const currentOrder = await db.category.aggregate({
      where: { parentCategoryId: data.parentCategoryId ?? null },
      _max: { sortOrder: true },
    });
    return db.category.create({
      data: {
        slug: data.slug,
        parentCategoryId: data.parentCategoryId ?? null,
        sourceLangCode: data.translations[0]?.langCode ?? null,
        sortOrder: (currentOrder._max.sortOrder ?? -1) + 1,
        isActive: data.isActive,
        showAppDownload: data.showAppDownload,
        showQuestionSubmission: data.showQuestionSubmission,
        actionType: data.actionType,
        targetAgeGroups: data.targetAgeGroups,
        targetGenders: data.targetGenders,
        targetReligions: data.targetReligions,
        translations: { create: data.translations },
      },
      select: CATEGORY_SELECTION,
    });
  }

  async update(id, data) {
    const updateData = { ...data };
    if (Object.hasOwn(updateData, 'parentCategoryId')) {
      const existing = await db.category.findUnique({ where: { id }, select: { parentCategoryId: true } });
      if (existing?.parentCategoryId !== updateData.parentCategoryId) {
        const destinationOrder = await db.category.aggregate({
          where: { parentCategoryId: updateData.parentCategoryId },
          _max: { sortOrder: true },
        });
        updateData.sortOrder = (destinationOrder._max.sortOrder ?? -1) + 1;
      }
    }
    return db.category.update({ where: { id }, data: updateData, select: CATEGORY_SELECTION });
  }

  async reorderSiblings(parentCategoryId, categoryIds) {
    return db.$transaction(async transaction => {
      const siblings = await transaction.category.findMany({
        where: { parentCategoryId },
        select: { id: true },
      });
      const siblingIds = new Set(siblings.map(category => category.id));
      if (siblingIds.size !== categoryIds.length || categoryIds.some(id => !siblingIds.has(id))) {
        return false;
      }
      for (const [sortOrder, id] of categoryIds.entries()) {
        await transaction.category.update({ where: { id }, data: { sortOrder } });
      }
      return true;
    });
  }

  async delete(id) {
    return db.category.delete({ where: { id }, select: { id: true, slug: true } });
  }

  async createTranslation(categoryId, data) {
    return db.categoryTranslation.create({
      data: { categoryId, ...data },
      select: TRANSLATION_SELECTION,
    });
  }

  async updateTranslation(categoryId, langCode, data) {
    return db.categoryTranslation.update({
      where: { categoryId_langCode: { categoryId, langCode } },
      data,
      select: TRANSLATION_SELECTION,
    });
  }

  async deleteTranslation(categoryId, langCode) {
    return db.categoryTranslation.delete({
      where: { categoryId_langCode: { categoryId, langCode } },
    });
  }

  async isLanguageActive(code) {
    return db.language.findFirst({ where: { code, isActive: true }, select: { code: true } });
  }

  async activeProfileOptionCodes(type, codes) {
    if (codes.length === 0) return [];
    const options = await db.profileOption.findMany({
      where: { type, code: { in: codes }, isActive: true },
      select: { code: true },
    });
    return options.map(option => option.code);
  }

  async findProfileByTelegramChatId(telegramChatId) {
    return db.user.findUnique({
      where: { telegramChatId },
      select: { profile: { select: { age: true, gender: true, religion: true } } },
    });
  }

  async findHierarchyIds() {
    return db.category.findMany({ select: { id: true, parentCategoryId: true } });
  }

  async hasSubcategories(id) {
    return db.category.findFirst({ where: { parentCategoryId: id }, select: { id: true } });
  }

  async hasSubcategoriesInLanguage(id, langCode) {
    return db.category.findFirst({
      where: {
        parentCategoryId: id,
        translations: { some: { langCode } },
      },
      select: { id: true },
    });
  }

  async findChildren(parentCategoryId) {
    return db.category.findMany({
      where: { parentCategoryId },
      select: { id: true },
    });
  }

  async hasTopicChild(parentCategoryId) {
    return db.category.findFirst({
      where: { parentCategoryId, actionType: 'TOPIC', isActive: true },
      select: { id: true },
    });
  }

  async hasQuestionSubmissionChild(parentCategoryId, excludeCategoryId) {
    return db.category.findFirst({
      where: {
        parentCategoryId,
        actionType: 'QUESTION_SUBMISSION',
        ...(excludeCategoryId ? { id: { not: excludeCategoryId } } : {}),
      },
      select: { id: true },
    });
  }

  async hasAppDownloadChild(parentCategoryId, excludeCategoryId) {
    return db.category.findFirst({
      where: {
        parentCategoryId,
        actionType: 'APP_DOWNLOAD',
        ...(excludeCategoryId ? { id: { not: excludeCategoryId } } : {}),
      },
      select: { id: true },
    });
  }

  async hasContent(id) {
    return db.content.findFirst({ where: { categoryId: id }, select: { id: true } });
  }

  async hasArticleContent(id) {
    return db.content.findFirst({
      where: { categoryId: id, contentType: 'ARTICLE' },
      select: { id: true },
    });
  }
}

export default new CategoryRepository();
