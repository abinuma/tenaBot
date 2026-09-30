import db from '../../config/database.js';

const TRANSLATION_SELECTION = Object.freeze({
  id: true,
  langCode: true,
  name: true,
  heading: true,
  description: true,
  createdAt: true,
  updatedAt: true,
});

const CATEGORY_SELECTION = Object.freeze({
  id: true,
  slug: true,
  parentCategoryId: true,
  parent: { select: { id: true, slug: true } },
  subcategories: { select: { id: true, slug: true } },
  isActive: true,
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
        actionType: true,
        targetAgeGroups: true,
        targetGenders: true,
        targetReligions: true,
        translations: {
          where: { langCode },
          select: { name: true, heading: true, description: true },
        },
      },
      orderBy: { slug: 'asc' },
    });
  }

  async findMany() {
    const categories = await db.category.findMany({ select: CATEGORY_SELECTION, orderBy: { slug: 'asc' } });
    return categories.map(exposeArticleCount);
  }

  async findById(id) {
    return db.category.findUnique({ where: { id }, select: CATEGORY_SELECTION });
  }

  async create(data) {
    return db.category.create({
      data: {
        slug: data.slug,
        parentCategoryId: data.parentCategoryId ?? null,
        isActive: data.isActive,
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
    return db.category.update({ where: { id }, data, select: CATEGORY_SELECTION });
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
