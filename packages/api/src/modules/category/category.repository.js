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
  createdAt: true,
  updatedAt: true,
  translations: { select: TRANSLATION_SELECTION, orderBy: { langCode: 'asc' } },
});

export class CategoryRepository {
  async findActiveLocalized(langCode) {
    return db.category.findMany({
      where: { isActive: true, translations: { some: { langCode } } },
      select: {
        id: true,
        slug: true,
        parentCategoryId: true,
        translations: {
          where: { langCode },
          select: { name: true, heading: true, description: true },
        },
      },
      orderBy: { slug: 'asc' },
    });
  }

  async findMany() {
    return db.category.findMany({ select: CATEGORY_SELECTION, orderBy: { slug: 'asc' } });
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

  async findHierarchyIds() {
    return db.category.findMany({ select: { id: true, parentCategoryId: true } });
  }

  async hasSubcategories(id) {
    return db.category.findFirst({ where: { parentCategoryId: id }, select: { id: true } });
  }
}

export default new CategoryRepository();
