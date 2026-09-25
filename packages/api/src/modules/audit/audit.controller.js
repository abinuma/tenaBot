import { paginated } from '../../utils/apiResponse.js';
import auditService from './audit.service.js';

export async function list(req, res, next) {
  try {
    const result = await auditService.list(req.validated.query);
    paginated(res, result.auditLogs, result.pagination);
  } catch (err) {
    next(err);
  }
}
