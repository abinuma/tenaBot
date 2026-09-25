import db from '../../config/database.js';

const ACTIVE_LANGUAGE_SELECTION = Object.freeze({
  code: true,
  name: true,
});

export class LanguageRepository {
  async findActive() {
    return db.language.findMany({
      where: { isActive: true },
      select: ACTIVE_LANGUAGE_SELECTION,
      orderBy: { code: 'asc' },
    });
  }
}

export default new LanguageRepository();
