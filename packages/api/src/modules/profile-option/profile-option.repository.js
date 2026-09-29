import db from '../../config/database.js';

const TRANSLATION_SELECT = { langCode: true, label: true, createdAt: true, updatedAt: true };
const OPTION_SELECT = {
  id: true,
  type: true,
  code: true,
  sortOrder: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  translations: { select: TRANSLATION_SELECT, orderBy: { langCode: 'asc' } },
};

export class ProfileOptionRepository {
  async list(type) {
    return db.profileOption.findMany({ where: { type }, select: OPTION_SELECT, orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }] });
  }

  async listActive(type, langCode) {
    const options = await db.profileOption.findMany({
      where: { type, isActive: true },
      select: {
        code: true,
        sortOrder: true,
        translations: { select: { langCode: true, label: true } },
      },
      orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
    });
    return options.map(({ code, translations }) => {
      const translation = translations.find(item => item.langCode === langCode)
        ?? translations.find(item => item.langCode === 'en')
        ?? translations[0];
      return { code, label: translation?.label ?? code };
    });
  }

  async create(type, data) {
    return db.profileOption.create({
      data: { ...data, type, translations: { create: data.translations } },
      select: OPTION_SELECT,
    });
  }

  async findById(type, id) {
    return db.profileOption.findFirst({ where: { id, type }, select: OPTION_SELECT });
  }

  async update(type, id, data) {
    const { translations, ...fields } = data;
    return db.profileOption.update({
      where: { id },
      data: {
        ...fields,
        ...(translations ? {
          translations: {
            upsert: translations.map(({ langCode, label }) => ({
              where: { optionId_langCode: { optionId: id, langCode } },
              create: { langCode, label },
              update: { label },
            })),
          },
        } : {}),
      },
      select: OPTION_SELECT,
    });
  }

  async delete(id) {
    return db.profileOption.delete({ where: { id }, select: { id: true, code: true } });
  }

  async usage(type, code) {
    if (type === 'AGE_GROUP') return db.userProfile.count({ where: { age: code } });
    return db.userProfile.count({ where: { religion: code } });
  }

  async isLanguageActive(code) {
    return db.language.findFirst({ where: { code, isActive: true }, select: { code: true } });
  }
}

export default new ProfileOptionRepository();
