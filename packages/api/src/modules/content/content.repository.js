import db from '../../config/database.js';

const TRANSLATION_SELECTION = Object.freeze({
  id: true,
  langCode: true,
  title: true,
  body: true,
  mediaUrl: true,
  status: true,
  createdAt: true,
  updatedAt: true,
});

const CONTENT_SELECTION = Object.freeze({
  id: true,
  contentType: true,
  status: true,
  categoryId: true,
  authorId: true,
  reviewerId: true,
  reviewedAt: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
  category: { select: { id: true, slug: true } },
  translations: { select: TRANSLATION_SELECTION, orderBy: { langCode: 'asc' } },
});

export class ContentRepository {
  async findPublished({ categoryId, categoryIds, contentType, rootContent, langCode, skip, take }) {
    const where = {
      status: 'PUBLISHED',
      ...(rootContent
        ? { categoryId: null }
        : categoryIds?.length
          ? { categoryId: { in: categoryIds } }
          : { categoryId }),
      ...(contentType ? { contentType } : {}),
      translations: { some: { langCode, status: 'PUBLISHED' } },
    };
    return db.$transaction([
      db.content.findMany({
        where,
        select: {
          id: true,
          categoryId: true,
          contentType: true,
          publishedAt: true,
          translations: {
            where: { langCode, status: 'PUBLISHED' },
            select: { title: true, body: true, mediaUrl: true },
          },
        },
        orderBy: [
          { contentType: 'desc' },
          { publishedAt: 'desc' },
          { createdAt: 'desc' },
        ],
        skip,
        take,
      }),
      db.content.count({ where }),
    ]);
  }

  async findMany({ skip, take, categoryId, contentType }) {
    const where = {
      ...(categoryId ? { categoryId } : {}),
      ...(contentType ? { contentType } : {}),
    };
    return db.$transaction([
      db.content.findMany({
        where,
        select: CONTENT_SELECTION,
        orderBy: { updatedAt: 'desc' },
        skip,
        take,
      }),
      db.content.count({ where }),
    ]);
  }

  async findById(id) {
    return db.content.findUnique({ where: { id }, select: CONTENT_SELECTION });
  }

  async create(data) {
    return db.content.create({
      data: {
        categoryId: data.categoryId ?? null,
        contentType: data.contentType,
        authorId: data.authorId,
        translations: { create: data.translations },
      },
      select: CONTENT_SELECTION,
    });
  }

  async update(id, data) {
    return db.content.update({ where: { id }, data, select: CONTENT_SELECTION });
  }

  async updateStatus(id, data, publishTranslations) {
    return db.$transaction(async transaction => {
      await transaction.content.update({ where: { id }, data });
      if (publishTranslations) {
        await transaction.contentTranslation.updateMany({
          where: { contentId: id },
          data: { status: 'PUBLISHED' },
        });
      }
      return transaction.content.findUnique({ where: { id }, select: CONTENT_SELECTION });
    });
  }

  async delete(id) {
    return db.content.delete({ where: { id }, select: { id: true } });
  }

  async categoryExists(id) {
    return db.category.findUnique({
      where: { id },
      select: {
        id: true,
        parentCategoryId: true,
        actionType: true,
        subcategories: { select: { id: true } },
      },
    });
  }

  async isLanguageActive(code) {
    return db.language.findFirst({ where: { code, isActive: true }, select: { code: true } });
  }
}

export default new ContentRepository();
