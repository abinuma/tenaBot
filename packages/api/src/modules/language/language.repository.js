import db from '../../config/database.js';

const ACTIVE_LANGUAGE_SELECTION = Object.freeze({ code: true, name: true });
const LANGUAGE_SELECTION = Object.freeze({
  code: true,
  name: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
});

export class LanguageRepository {
  async findAll() {
    return db.language.findMany({ select: LANGUAGE_SELECTION, orderBy: { code: 'asc' } });
  }

  async findActive() {
    return db.language.findMany({ where: { isActive: true }, select: ACTIVE_LANGUAGE_SELECTION, orderBy: { code: 'asc' } });
  }

  async findByCode(code) {
    return db.language.findUnique({ where: { code }, select: LANGUAGE_SELECTION });
  }

  async countActive() {
    return db.language.count({ where: { isActive: true } });
  }

  async create(data) {
    return db.language.create({ data, select: LANGUAGE_SELECTION });
  }

  async update(code, data) {
    return db.language.update({ where: { code }, data, select: LANGUAGE_SELECTION });
  }

  async delete(code) {
    return db.language.delete({ where: { code }, select: LANGUAGE_SELECTION });
  }

  async usage(code) {
    const counts = await Promise.all([
      db.user.count({ where: { langCode: code } }),
      db.categoryTranslation.count({ where: { langCode: code } }),
      db.contentTranslation.count({ where: { langCode: code } }),
      db.question.count({ where: { langCode: code } }),
      db.profileOptionTranslation.count({ where: { langCode: code } }),
      db.appDownloadTranslation.count({ where: { langCode: code } }),
      db.questionSubmissionTranslation.count({ where: { langCode: code } }),
      db.staffLanguageAssignment.count({ where: { langCode: code } }),
      db.systemTextTranslation.count({ where: { langCode: code } }),
    ]);
    return counts.reduce((sum, count) => sum + count, 0);
  }
}

export default new LanguageRepository();
