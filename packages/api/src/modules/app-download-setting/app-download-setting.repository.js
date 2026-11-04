import db from '../../config/database.js';

const SELECTION = Object.freeze({
  langCode: true,
  audienceGender: true,
  prompt: true,
  appStoreLabel: true,
  playStoreLabel: true,
  createdAt: true,
  updatedAt: true,
  language: { select: { code: true, name: true, isActive: true } },
});

export class AppDownloadSettingRepository {
  async findAll() {
    return db.appDownloadTranslation.findMany({
      select: SELECTION,
      orderBy: { langCode: 'asc' },
    });
  }

  async findByLanguage(langCode, audienceGender = 'generic') {
    return db.appDownloadTranslation.findUnique({
      where: { langCode_audienceGender: { langCode, audienceGender } },
      select: SELECTION,
    });
  }

  async upsert(langCode, audienceGender, data) {
    return db.appDownloadTranslation.upsert({
      where: { langCode_audienceGender: { langCode, audienceGender } },
      create: { langCode, audienceGender, ...data },
      update: data,
      select: SELECTION,
    });
  }

  async isLanguageActive(code) {
    return db.language.findFirst({ where: { code, isActive: true }, select: { code: true } });
  }
}

export default new AppDownloadSettingRepository();
