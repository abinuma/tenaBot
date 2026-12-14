import db from '../../config/database.js';
import { PASSWORD_SETUP_REQUIRED } from './auth.constants.js';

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

  async createSetupLink(data) {
    return db.magicLink.create({ data });
  }

  async findSetupLinkByHash(tokenHash) {
    return db.magicLink.findUnique({
      where: { tokenHash },
      include: {
        staff: {
          include: {
            roles: true,
            translatorLanguages: { select: { langCode: true } },
          },
        },
      },
    });
  }

  async completeAccountSetup({ linkId, staffId, passwordHash }) {
    return db.$transaction(async transaction => {
      const consumed = await transaction.magicLink.updateMany({
        where: { id: linkId, staffId, usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
      });
      if (consumed.count !== 1) return false;

      const updated = await transaction.staff.updateMany({
        where: { id: staffId, isActive: true, passwordHash: PASSWORD_SETUP_REQUIRED },
        data: { passwordHash },
      });
      if (updated.count !== 1) return false;
      return true;
    });
  }

  async invalidateUnusedSetupLinks(staffId) {
    return db.magicLink.updateMany({
      where: { staffId, usedAt: null },
      data: { usedAt: new Date() },
    });
  }

}

export default new AuthRepository();
