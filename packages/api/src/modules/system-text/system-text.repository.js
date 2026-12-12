import db from '../../config/database.js';

export class SystemTextRepository {
  async findPublishedForBot(langCode) {
    const where = {
      status: 'PUBLISHED',
      language: { isActive: true },
      ...(langCode ? { langCode } : {}),
    };

    return db.systemTextTranslation.findMany({
      where,
      select: {
        langCode: true,
        key: true,
        value: true,
      },
      orderBy: [{ langCode: 'asc' }, { key: 'asc' }],
    });
  }

  async findPaginated({ langCode, search, status, page = 1, limit = 50, allowedLanguages }) {
    const where = {
      ...(allowedLanguages ? { langCode: { in: allowedLanguages } } : {}),
      ...(langCode ? { langCode } : {}),
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { key: { contains: search, mode: 'insensitive' } },
              { value: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      db.systemTextTranslation.findMany({
        where,
        select: {
          id: true,
          langCode: true,
          key: true,
          value: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: [{ key: 'asc' }, { langCode: 'asc' }],
        skip,
        take: limit,
      }),
      db.systemTextTranslation.count({ where }),
    ]);

    return [items, total];
  }

  async findByLangAndKey(langCode, key) {
    return db.systemTextTranslation.findUnique({
      where: {
        langCode_key: { langCode, key },
      },
    });
  }

  async findById(id) {
    return db.systemTextTranslation.findUnique({
      where: { id },
    });
  }

  async upsert({ langCode, key, value, status = 'PUBLISHED' }) {
    return db.systemTextTranslation.upsert({
      where: {
        langCode_key: { langCode, key },
      },
      create: {
        langCode,
        key,
        value,
        status,
      },
      update: {
        value,
        status,
      },
    });
  }

  async update(id, data) {
    return db.systemTextTranslation.update({
      where: { id },
      data,
    });
  }

  async delete(id) {
    return db.systemTextTranslation.delete({
      where: { id },
    });
  }

  async findDistinctKeys() {
    const records = await db.systemTextTranslation.findMany({
      select: { key: true },
      distinct: ['key'],
      orderBy: { key: 'asc' },
    });
    return records.map(r => r.key);
  }

  async getLanguageStats() {
    return db.systemTextTranslation.groupBy({
      by: ['langCode', 'status'],
      _count: {
        _all: true,
      },
    });
  }

  async isLanguageActive(code) {
    const count = await db.language.count({
      where: { code, isActive: true },
    });
    return count > 0;
  }
}

export default new SystemTextRepository();
