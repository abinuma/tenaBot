import db from '../../config/database.js';

const STAFF_WITH_ROLES = Object.freeze({ roles: true });

export class AuthRepository {
  async findStaffByEmail(email) {
    return db.staff.findUnique({ where: { email }, include: STAFF_WITH_ROLES });
  }

  async findStaffById(id) {
    return db.staff.findUnique({ where: { id }, include: STAFF_WITH_ROLES });
  }

  async findSessionById(id) {
    return db.staffSession.findUnique({ where: { id } });
  }

  async createSession(data) {
    return db.staffSession.create({ data });
  }

  async revokeSession(id) {
    return db.staffSession.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllStaffSessions(staffId) {
    return db.staffSession.updateMany({
      where: { staffId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}

export default new AuthRepository();
