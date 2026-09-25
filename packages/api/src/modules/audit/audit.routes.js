import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validate from '../../middleware/validate.js';
import { list } from './audit.controller.js';
import { listAuditLogsSchema } from './audit.validation.js';

const auditRouter = Router();

auditRouter.get(
  '/',
  authenticate,
  authorize('SUPER_ADMIN', 'ANALYST'),
  validate(listAuditLogsSchema, 'query'),
  list
);

export default auditRouter;
