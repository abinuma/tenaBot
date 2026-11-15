import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validate from '../../middleware/validate.js';
import {
  create,
  generateMagicLink,
  list,
  revokeSessions,
  setActive,
  update,
  updatePassword,
} from './staff.controller.js';
import {
  createStaffSchema,
  listStaffSchema,
  staffIdParamsSchema,
  updateStaffActiveSchema,
  updateStaffPasswordSchema,
  updateStaffSchema,
} from './staff.validation.js';

const staffRouter = Router();

staffRouter.use(authenticate, authorize('SUPER_ADMIN'));

/**
 * @openapi
 * /api/v1/staff:
 *   get:
 *     tags: [Staff]
 *     summary: List staff accounts
 *     description: Paginated staff directory, newest first. Requires SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/PageParam'
 *       - $ref: '#/components/parameters/LimitParam'
 *     responses:
 *       200:
 *         description: A page of staff accounts.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/StaffListEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 */
staffRouter.get('/', validate(listStaffSchema, 'query'), list);
/**
 * @openapi
 * /api/v1/staff:
 *   post:
 *     tags: [Staff]
 *     summary: Create a staff account
 *     description: >
 *       Creates the account with the given roles and writes a `STAFF_CREATED` audit
 *       entry. Translator accounts require one or more active translatorLanguages.
 *       Passwords must be 4 to 128 characters. Requires SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/StaffCreateRequest'
 *     responses:
 *       201:
 *         description: The created staff account.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/StaffEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 *       409:
 *         $ref: '#/components/responses/Conflict'
 */
staffRouter.post('/', validate(createStaffSchema), create);
/**
 * @openapi
 * /api/v1/staff/{id}:
 *   put:
 *     tags: [Staff]
 *     summary: Update a staff account
 *     description: >
 *       Updates the email, name, role set and/or translator language assignments,
 *       then writes a `STAFF_UPDATED` audit entry. Translator assignments must
 *       reference active languages. Removing the TRANSLATOR role clears assignments.
 *       A Super Admin cannot remove their own SUPER_ADMIN role. Requires SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdParam'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/StaffUpdateRequest'
 *     responses:
 *       200:
 *         description: The updated staff account.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/StaffEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 *       409:
 *         $ref: '#/components/responses/Conflict'
 */
staffRouter.put('/:id', validate(staffIdParamsSchema, 'params'), validate(updateStaffSchema), update);
/**
 * @openapi
 * /api/v1/staff/{id}/active:
 *   patch:
 *     tags: [Staff]
 *     summary: Activate or deactivate a staff account
 *     description: >
 *       Flips the account state and writes a `STAFF_ACTIVATED` or
 *       `STAFF_DEACTIVATED` audit entry. A Super Admin cannot deactivate their own
 *       account. Requires SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdParam'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/StaffActiveUpdateRequest'
 *     responses:
 *       200:
 *         description: The updated staff account.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/StaffEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
staffRouter.patch(
  '/:id/active',
  validate(staffIdParamsSchema, 'params'),
  validate(updateStaffActiveSchema),
  setActive
);
/**
 * @openapi
 * /api/v1/staff/{id}/password:
 *   put:
 *     tags: [Staff]
 *     summary: Reset a staff password
 *     description: >
 *       Stores the new password hash, revokes every active session of that staff
 *       member and writes a `STAFF_PASSWORD_RESET` audit entry. The new password
 *       must be 4 to 128 characters. Requires SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdParam'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PasswordResetRequest'
 *     responses:
 *       204:
 *         description: Password updated and sessions revoked.
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
staffRouter.put(
  '/:id/password',
  validate(staffIdParamsSchema, 'params'),
  validate(updateStaffPasswordSchema),
  updatePassword
);

/**
 * @openapi
 * /api/v1/staff/{id}/magic-link:
 *   post:
 *     tags: [Staff]
 *     summary: Generate a one-time magic login link for a translator
 *     description: Generates a 24-hour one-time login link for an active translator. Requires SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdParam'
 *     responses:
 *       200:
 *         description: Magic link details including URL and expiration.
 */
staffRouter.post(
  '/:id/magic-link',
  validate(staffIdParamsSchema, 'params'),
  generateMagicLink
);

/**
 * @openapi
 * /api/v1/staff/{id}/revoke-sessions:
 *   post:
 *     tags: [Staff]
 *     summary: Revoke all active sessions for a staff member
 *     description: Invalidates all refresh tokens and sessions for the specified staff member. Requires SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdParam'
 *     responses:
 *       200:
 *         description: Sessions successfully revoked.
 */
staffRouter.post(
  '/:id/revoke-sessions',
  validate(staffIdParamsSchema, 'params'),
  revokeSessions
);

export default staffRouter;
