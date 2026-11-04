import db from '../../config/database.js';

const SELECTION = Object.freeze({
  langCode: true,
  buttonLabel: true,
  confirmationMessage: true,
  createdAt: true,
  updatedAt: true,
  language: { select: { code: true, name: true, isActive: true } },
});

export class QuestionSubmissionSettingRepository {
  async findAll() {
    return db.questionSubmissionTranslation.findMany({
      select: SELECTION,
      orderBy: { langCode: 'asc' },
    });
  }

  async findByLanguage(langCode) {
    return db.questionSubmissionTranslation.findUnique({
      where: { langCode },
      select: SELECTION,
    });
  }

  async upsert(langCode, data) {
    return db.questionSubmissionTranslation.upsert({
      where: { langCode },
      create: { langCode, ...data },
      update: data,
      select: SELECTION,
    });
  }

  async isLanguageActive(code) {
    return db.language.findFirst({ where: { code, isActive: true }, select: { code: true } });
  }
}

export default new QuestionSubmissionSettingRepository();
