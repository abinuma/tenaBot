import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validate from '../../middleware/validate.js';
import { list } from './audit.controller.js';
import { listAuditLogsSchema } from './audit.validation.js';

const auditRouter = Router();

/**
 * @openapi
 * /api/v1/audit-logs:
 *   get:
 *     tags: [Audit Logs]
 *     summary: List audit log entries
 *     description: >
 *       Read-only audit trail, newest first, filterable by actor, action, resource
 *       type, resource ID and a timestamp range. `from` must be earlier than or
 *       equal to `to`. Requires SUPER_ADMIN or ANALYST.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/PageParam'
 *       - $ref: '#/components/parameters/LimitParam'
 *       - $ref: '#/components/parameters/ActorIdQueryParam'
 *       - $ref: '#/components/parameters/ActionQueryParam'
 *       - $ref: '#/components/parameters/ResourceTypeQueryParam'
 *       - $ref: '#/components/parameters/ResourceIdQueryParam'
 *       - $ref: '#/components/parameters/FromQueryParam'
 *       - $ref: '#/components/parameters/ToQueryParam'
 *     responses:
 *       200:
 *         description: A page of audit log entries.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuditLogListEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 */
auditRouter.get(
  '/',
  authenticate,
  authorize('SUPER_ADMIN', 'ANALYST'),
  validate(listAuditLogsSchema, 'query'),
  list
);

export default auditRouter;
