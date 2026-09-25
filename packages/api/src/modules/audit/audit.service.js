import { parsePagination } from '../../utils/pagination.js';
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

  async list(query) {
    const pagination = parsePagination(query);
    const [auditLogs, total] = await auditRepository.findMany({
      ...query,
      skip: pagination.skip,
      take: pagination.take,
    });
    return {
      auditLogs,
      pagination: { page: pagination.page, limit: pagination.limit, total },
    };
  }
}

export default new AuditService();
