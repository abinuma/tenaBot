import { Router } from 'express';
import { authenticate, authenticateBot } from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import { botRateLimiter } from '../../middleware/rateLimiter.js';
import validate from '../../middleware/validate.js';
import {
  create,
  listActive,
  listAll,
  remove,
  update,
} from './profile-option.controller.js';
import {
  createProfileOptionSchema,
  PROFILE_OPTION_TYPES,
  profileOptionListQuerySchema,
  profileOptionParamsSchema,
  profileOptionTypeParamsSchema,
  updateProfileOptionSchema,
} from './profile-option.validation.js';

const router = Router();
const manage = [authenticate, authorize('SUPER_ADMIN', 'CONTENT_MANAGER')];
function setType(req, _res, next) {
  req.profileOptionType = PROFILE_OPTION_TYPES[req.validated.params.type];
  next();
}

/**
 * @openapi
 * /api/v1/profile-options/{type}/admin:
 *   get:
 *     tags: [Users]
 *     summary: List all profile options for admins
 *     description: Includes inactive options and all available translations. Requires SUPER_ADMIN or CONTENT_MANAGER.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: type
 *         required: true
 *         schema: { type: string, enum: [age-groups, religions] }
 *     responses:
 *       200:
 *         description: Configured profile options.
 */
router.get(
  '/:type/admin',
  ...manage,
  validate(profileOptionTypeParamsSchema, 'params'),
  setType,
  listAll
);
/**
 * @openapi
 * /api/v1/profile-options/{type}:
 *   get:
 *     tags: [Users]
 *     summary: List active age groups or religions
 *     description: Bot endpoint. Returns active option codes and a label translated to the requested language when available.
 *     security:
 *       - BotApiKey: []
 *     parameters:
 *       - in: path
 *         name: type
 *         required: true
 *         schema: { type: string, enum: [age-groups, religions] }
 *       - in: query
 *         name: lang
 *         schema: { type: string, default: en }
 *     responses:
 *       200:
 *         description: Active profile options.
 */
router.get(
  '/:type',
  botRateLimiter,
  authenticateBot,
  validate(profileOptionTypeParamsSchema, 'params'),
  setType,
  validate(profileOptionListQuerySchema, 'query'),
  listActive
);
/**
 * @openapi
 * /api/v1/profile-options/{type}:
 *   post:
 *     tags: [Users]
 *     summary: Create an age group or religion
 *     description: Codes are unique within their option type. Requires SUPER_ADMIN or CONTENT_MANAGER.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: type
 *         required: true
 *         schema: { type: string, enum: [age-groups, religions] }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [code, translations]
 *             properties:
 *               code: { type: string }
 *               sortOrder: { type: integer }
 *               isActive: { type: boolean }
 *               translations:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [langCode, label]
 *                   properties:
 *                     langCode: { type: string }
 *                     label: { type: string }
 *     responses:
 *       201:
 *         description: Created profile option.
 */
router.post(
  '/:type',
  ...manage,
  validate(profileOptionTypeParamsSchema, 'params'),
  setType,
  validate(createProfileOptionSchema),
  create
);
/**
 * @openapi
 * /api/v1/profile-options/{type}/{id}:
 *   put:
 *     tags: [Users]
 *     summary: Update a profile option
 *     description: Options used by profiles cannot have their code changed. Requires SUPER_ADMIN or CONTENT_MANAGER.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: type
 *         required: true
 *         schema: { type: string, enum: [age-groups, religions] }
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               code: { type: string }
 *               sortOrder: { type: integer }
 *               isActive: { type: boolean }
 *               translations: { type: array, items: { type: object } }
 *     responses:
 *       200:
 *         description: Updated profile option.
 */
router.put(
  '/:type/:id',
  ...manage,
  validate(profileOptionParamsSchema, 'params'),
  setType,
  validate(updateProfileOptionSchema),
  update
);
/**
 * @openapi
 * /api/v1/profile-options/{type}/{id}:
 *   delete:
 *     tags: [Users]
 *     summary: Delete an unused profile option
 *     description: Options saved in profiles cannot be deleted and should be deactivated. Requires SUPER_ADMIN or CONTENT_MANAGER.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: type
 *         required: true
 *         schema: { type: string, enum: [age-groups, religions] }
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       204:
 *         description: Profile option deleted.
 *       409:
 *         description: Option is referenced by a saved profile.
 */
router.delete(
  '/:type/:id',
  ...manage,
  validate(profileOptionParamsSchema, 'params'),
  setType,
  remove
);

export default router;
