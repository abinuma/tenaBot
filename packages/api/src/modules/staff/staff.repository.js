import db from '../../config/database.js';

const STAFF_SELECTION = Object.freeze({
  id: true,
  email: true,
  name: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  roles: { select: { role: true } },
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
    return db.staff.create({
      data: {
        ...data,
        roles: { create: data.roles.map(role => ({ role })) },
      },
      select: STAFF_SELECTION,
    });
  }

  async update(id, data) {
    const { roles, ...staffData } = data;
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
      },
      select: STAFF_SELECTION,
    });
  }

  async updatePassword(id, passwordHash) {
    return db.staff.update({ where: { id }, data: { passwordHash } });
  }
}

export default new StaffRepository();
