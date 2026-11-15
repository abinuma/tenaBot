import db from '../../config/database.js';

const STAFF_SELECTION = Object.freeze({
  id: true,
  email: true,
  name: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  roles: { select: { role: true } },
  translatorLanguages: { select: { langCode: true } },
});

export class StaffRepository {
  async findMany({ skip, take }) {
    return db.staff.findMany({
      select: STAFF_SELECTION,
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    });
  }

  async count() {
    return db.staff.count();
  }

  async findById(id) {
    return db.staff.findUnique({ where: { id }, select: STAFF_SELECTION });
  }

  async create(data) {
    const { roles, translatorLanguages = [], ...staffData } = data;
    return db.staff.create({
      data: {
        ...staffData,
        roles: { create: roles.map(role => ({ role })) },
        translatorLanguages: {
          create: translatorLanguages.map(langCode => ({ langCode })),
        },
      },
      select: STAFF_SELECTION,
    });
  }

  async update(id, data) {
    const { roles, translatorLanguages, ...staffData } = data;
    return db.staff.update({
      where: { id },
      data: {
        ...staffData,
        ...(roles
          ? {
              roles: {
                deleteMany: {},
                create: roles.map(role => ({ role })),
              },
            }
          : {}),
        ...(translatorLanguages
          ? {
              translatorLanguages: {
                deleteMany: {},
                create: translatorLanguages.map(langCode => ({ langCode })),
              },
            }
          : {}),
      },
      select: STAFF_SELECTION,
    });
  }

  async updatePassword(id, passwordHash) {
    return db.staff.update({ where: { id }, data: { passwordHash } });
  }

  async findActiveLanguageCodes(codes) {
    return db.language.findMany({
      where: { code: { in: codes }, isActive: true },
      select: { code: true },
    });
  }

  async delete(id) {
    return db.staff.delete({ where: { id } });
  }
}

export default new StaffRepository();
