import db from '../../config/database.js';

export class AuditRepository {
  async create(data) {
    return db.auditLog.create({ data });
  }
}

export default new AuditRepository();
