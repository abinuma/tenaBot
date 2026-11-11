import db from '../../config/database.js';

const TRANSLATION_SELECTION = Object.freeze({
  id: true,
  contentId: true,
  langCode: true,
  title: true,
  body: true,
  mediaUrl: true,
  status: true,
  createdAt: true,
  updatedAt: true,
});

export class TranslationRepository {
  async findByContentId({ contentId, skip, take }) {
    const where = { contentId };
    return db.$transaction([
      db.contentTranslation.findMany({
        where,
        select: TRANSLATION_SELECTION,
        orderBy: { langCode: 'asc' },
        skip,
        take,
      }),
      db.contentTranslation.count({ where }),
    ]);
  }

  async findByContentAndLang(contentId, langCode) {
    return db.contentTranslation.findUnique({
      where: { contentId_langCode: { contentId, langCode } },
      select: TRANSLATION_SELECTION,
    });
  }

  async findById(id) {
    return db.contentTranslation.findUnique({
      where: { id },
      select: TRANSLATION_SELECTION,
    });
  }

  async create(data) {
    return db.$transaction(async transaction => {
      const translation = await transaction.contentTranslation.create({
        data: { ...data, status: 'UNPUBLISHED' },
        select: TRANSLATION_SELECTION,
      });
      const content = await transaction.content.findUnique({
        where: { id: data.contentId },
        select: { sourceLangCode: true },
      });
      if (content?.sourceLangCode === data.langCode) {
        await transaction.content.update({
          where: { id: data.contentId },
          data: { status: 'DRAFT', publishedAt: null, reviewerId: null, reviewedAt: null },
        });
      }
      return translation;
    });
  }

  async update(id, data) {
    return db.$transaction(async transaction => {
      const updated = await transaction.contentTranslation.update({
        where: { id },
        data: { ...data, status: 'UNPUBLISHED' },
        select: TRANSLATION_SELECTION,
      });
      const remainingPublished = await transaction.contentTranslation.count({
        where: { contentId: updated.contentId, status: 'PUBLISHED' },
      });
      if (remainingPublished === 0) {
        await transaction.content.update({
          where: { id: updated.contentId },
          data: {
            status: 'DRAFT',
            publishedAt: null,
            reviewerId: null,
            reviewedAt: null,
          },
        });
      }
      return updated;
    });
  }

  async updateStatus(id, status) {
    return db.$transaction(async transaction => {
      const updated = await transaction.contentTranslation.update({
        where: { id },
        data: { status },
        select: TRANSLATION_SELECTION,
      });
      if (status === 'PUBLISHED') {
        await transaction.content.update({
          where: { id: updated.contentId },
          data: {
            status: 'PUBLISHED',
            publishedAt: new Date(),
          },
        });
      } else {
        const remainingPublished = await transaction.contentTranslation.count({
          where: { contentId: updated.contentId, status: 'PUBLISHED' },
        });
        if (remainingPublished === 0) {
          await transaction.content.update({
            where: { id: updated.contentId },
            data: {
              status: 'UNPUBLISHED',
            },
          });
        }
      }
      return updated;
    });
  }

  async delete(id) {
    return db.contentTranslation.delete({
      where: { id },
      select: { id: true },
    });
  }

  async contentExists(id) {
    return db.content.findUnique({ where: { id }, select: { id: true } });
  }

  async isLanguageActive(code) {
    return db.language.findFirst({ where: { code, isActive: true }, select: { code: true } });
  }
}

export default new TranslationRepository();
