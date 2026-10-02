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
  sourceLangCode: true,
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
      ...(rootContent
        ? { categoryId: null }
        : categoryIds?.length
          ? { categoryId: { in: categoryIds } }
          : { categoryId }),
      ...(contentType ? { contentType } : {}),
      translations: { some: { langCode, status: 'PUBLISHED' } },
      OR: [
        { sourceLangCode: langCode, status: 'PUBLISHED' },
        { sourceLangCode: { not: langCode } },
        { sourceLangCode: null },
      ],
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

  async findMany({ skip, take, categoryId, contentType, contentStatus, translationStatus, translationLangCode }) {
    const where = {
      ...(categoryId ? { categoryId } : {}),
      ...(contentType ? { contentType } : {}),
    };
    if (contentStatus || translationStatus || translationLangCode) {
      const filter = db.$queryRaw`
        SELECT content."id"
        FROM "Content" AS content
        WHERE (${categoryId}::text IS NULL OR content."categoryId"::text = ${categoryId}::text)
          AND (${contentType}::text IS NULL OR content."contentType"::text = ${contentType}::text)
          AND (${translationLangCode}::text IS NULL
            OR content."sourceLangCode" = ${translationLangCode}::text
            OR EXISTS (
              SELECT 1
              FROM "ContentTranslation" AS language_translation
              WHERE language_translation."contentId" = content."id"
                AND language_translation."langCode" = ${translationLangCode}::text
            ))
          AND (
            (${contentStatus}::text IS NULL AND ${translationStatus}::text IS NULL)
            OR (${contentStatus}::text IS NOT NULL AND content."status"::text = ${contentStatus}::text)
            OR (${translationStatus}::text IS NOT NULL AND EXISTS (
              SELECT 1
              FROM "ContentTranslation" AS status_translation
              WHERE status_translation."contentId" = content."id"
                AND (content."sourceLangCode" IS NULL OR status_translation."langCode" <> content."sourceLangCode")
                AND status_translation."status"::text = ${translationStatus}::text
            ))
          )
        ORDER BY content."updatedAt" DESC
        LIMIT ${take} OFFSET ${skip}
      `;
      const count = db.$queryRaw`
        SELECT COUNT(*)::int AS "total"
        FROM "Content" AS content
        WHERE (${categoryId}::text IS NULL OR content."categoryId"::text = ${categoryId}::text)
          AND (${contentType}::text IS NULL OR content."contentType"::text = ${contentType}::text)
          AND (${translationLangCode}::text IS NULL
            OR content."sourceLangCode" = ${translationLangCode}::text
            OR EXISTS (
              SELECT 1
              FROM "ContentTranslation" AS language_translation
              WHERE language_translation."contentId" = content."id"
                AND language_translation."langCode" = ${translationLangCode}::text
            ))
          AND (
            (${contentStatus}::text IS NULL AND ${translationStatus}::text IS NULL)
            OR (${contentStatus}::text IS NOT NULL AND content."status"::text = ${contentStatus}::text)
            OR (${translationStatus}::text IS NOT NULL AND EXISTS (
              SELECT 1
              FROM "ContentTranslation" AS status_translation
              WHERE status_translation."contentId" = content."id"
                AND (content."sourceLangCode" IS NULL OR status_translation."langCode" <> content."sourceLangCode")
                AND status_translation."status"::text = ${translationStatus}::text
            ))
          )
      `;
      const [matched, totals] = await Promise.all([filter, count]);
      const ids = matched.map(item => item.id);
      const records = ids.length
        ? await db.content.findMany({
            where: { id: { in: ids } },
            select: CONTENT_SELECTION,
            orderBy: { updatedAt: 'desc' },
          })
        : [];
      return [records, Number(totals[0]?.total ?? 0)];
    }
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
        sourceLangCode: data.translations[0]?.langCode ?? null,
        contentType: data.contentType,
        authorId: data.authorId,
        translations: { create: data.translations.map(translation => ({ ...translation, status: 'UNPUBLISHED' })) },
      },
      select: CONTENT_SELECTION,
    });
  }

  async update(id, data) {
    return db.$transaction(async transaction => {
      const content = await transaction.content.update({
        where: { id },
        data,
        select: { id: true, sourceLangCode: true },
      });
      if (content.sourceLangCode) {
        await transaction.contentTranslation.updateMany({
          where: { contentId: id, langCode: content.sourceLangCode },
          data: { status: 'UNPUBLISHED' },
        });
      }
      return transaction.content.findUnique({ where: { id }, select: CONTENT_SELECTION });
    });
  }

  async updateStatus(id, data) {
    return db.$transaction(async transaction => {
      const content = await transaction.content.update({ where: { id }, data });
      if (content.sourceLangCode) {
        await transaction.contentTranslation.updateMany({
          where: { contentId: id, langCode: content.sourceLangCode },
          data: { status: content.status === 'PUBLISHED' ? 'PUBLISHED' : 'UNPUBLISHED' },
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
