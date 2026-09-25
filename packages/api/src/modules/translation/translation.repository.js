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
    return db.contentTranslation.create({
      data,
      select: TRANSLATION_SELECTION,
    });
  }

  async update(id, data) {
    return db.contentTranslation.update({
      where: { id },
      data,
      select: TRANSLATION_SELECTION,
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
