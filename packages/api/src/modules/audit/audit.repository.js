import db from '../../config/database.js';

export class AuditRepository {
  async create(data) {
    return db.auditLog.create({ data });
  }

  async findMany({ actorId, action, resourceType, resourceId, from, to, skip, take }) {
    const where = {
      ...(actorId ? { actorId } : {}),
      ...(action ? { action } : {}),
      ...(resourceType ? { resourceType } : {}),
      ...(resourceId ? { resourceId } : {}),
      ...(from || to
        ? { timestamp: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
        : {}),
    };

    return db.$transaction([
      db.auditLog.findMany({
        where,
        orderBy: [{ timestamp: 'desc' }, { id: 'desc' }],
        skip,
        take,
      }),
      db.auditLog.count({ where }),
    ]);
  }
}

export default new AuditRepository();
