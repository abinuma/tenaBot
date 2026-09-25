import auditRepository from './audit.repository.js';

export class AuditService {
  async log(actorId, action, resourceType, resourceId, metadata = undefined) {
    return auditRepository.create({
      actorId,
      action,
      resourceType,
      resourceId,
      metadata,
    });
  }
}

export default new AuditService();
