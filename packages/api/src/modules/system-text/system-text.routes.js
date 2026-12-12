import { Router } from 'express';
import { authenticate, authenticateBot } from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import { botRateLimiter } from '../../middleware/rateLimiter.js';
import validate from '../../middleware/validate.js';
import {
  getForBot,
  getKeysAndStats,
  listAdmin,
  remove,
  save,
  saveBatch,
  updateStatus,
} from './system-text.controller.js';
import {
  batchSaveSystemTextSchema,
  botSystemTextsQuerySchema,
  idParamSchema,
  listAdminSystemTextsQuerySchema,
  saveSystemTextSchema,
  updateStatusSchema,
} from './system-text.validation.js';

const systemTextRouter = Router();

const staffAccess = [
  authenticate,
  authorize('SUPER_ADMIN', 'CONTENT_MANAGER', 'TRANSLATOR'),
];

/**
 * @openapi
 * /api/v1/system-texts/admin:
 *   get:
 *     tags: [System texts]
 *     summary: List system text translations for staff
 *     description: Paginated system texts. Translators see assigned languages; Admins/Managers see all.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: query
 *         name: langCode
 *         schema: { type: string, pattern: '^[a-z]{2,3}$' }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [PUBLISHED, UNPUBLISHED] }
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 50 }
 *     responses:
 *       200:
 *         description: Paginated translations list.
 */
systemTextRouter.get(
  '/admin',
  ...staffAccess,
  validate(listAdminSystemTextsQuerySchema, 'query'),
  listAdmin
);

/**
 * @openapi
 * /api/v1/system-texts/admin/keys:
 *   get:
 *     tags: [System texts]
 *     summary: Get all distinct keys and language completion stats
 *     description: Returns all known keys, English values, and per-language statistics.
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Key definitions and language coverage stats.
 */
systemTextRouter.get(
  '/admin/keys',
  ...staffAccess,
  getKeysAndStats
);

/**
 * @openapi
 * /api/v1/system-texts/admin:
 *   post:
 *     tags: [System texts]
 *     summary: Create or update a system text translation
 *     description: Translators can save UNPUBLISHED drafts for assigned languages; Admins can publish.
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [langCode, key, value]
 *             properties:
 *               langCode: { type: string, pattern: '^[a-z]{2,3}$' }
 *               key: { type: string }
 *               value: { type: string }
 *               status: { type: string, enum: [PUBLISHED, UNPUBLISHED] }
 *     responses:
 *       200:
 *         description: Saved system text translation.
 */
systemTextRouter.post(
  '/admin',
  ...staffAccess,
  validate(saveSystemTextSchema),
  save
);

/**
 * @openapi
 * /api/v1/system-texts/admin/batch:
 *   post:
 *     tags: [System texts]
 *     summary: Batch save system text translations for a language
 *     description: Save multiple key-value pairs at once.
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [langCode, translations]
 *             properties:
 *               langCode: { type: string, pattern: '^[a-z]{2,3}$' }
 *               translations:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [key, value]
 *                   properties:
 *                     key: { type: string }
 *                     value: { type: string }
 *                     status: { type: string, enum: [PUBLISHED, UNPUBLISHED] }
 *     responses:
 *       201:
 *         description: Saved system text translations.
 */
systemTextRouter.post(
  '/admin/batch',
  ...staffAccess,
  validate(batchSaveSystemTextSchema),
  saveBatch
);

/**
 * @openapi
 * /api/v1/system-texts/admin/{id}/status:
 *   patch:
 *     tags: [System texts]
 *     summary: Update publication status of a system text
 *     description: Publish or unpublish. Requires SUPER_ADMIN or CONTENT_MANAGER.
 *     security:
 *       - BearerAuth: []
 *     parameters:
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
 *             required: [status]
 *             properties:
 *               status: { type: string, enum: [PUBLISHED, UNPUBLISHED] }
 *     responses:
 *       200:
 *         description: Updated system text translation.
 */
systemTextRouter.patch(
  '/admin/:id/status',
  ...staffAccess,
  validate(idParamSchema, 'params'),
  validate(updateStatusSchema),
  updateStatus
);

/**
 * @openapi
 * /api/v1/system-texts/admin/{id}:
 *   delete:
 *     tags: [System texts]
 *     summary: Delete a non-English system text translation
 *     description: Requires SUPER_ADMIN or CONTENT_MANAGER. English keys cannot be deleted.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       204:
 *         description: Deleted.
 */
systemTextRouter.delete(
  '/admin/:id',
  ...staffAccess,
  validate(idParamSchema, 'params'),
  remove
);

/**
 * @openapi
 * /api/v1/system-texts:
 *   get:
 *     tags: [System texts]
 *     summary: Get published system texts for the Telegram bot
 *     description: Returns published system text strings grouped by language.
 *     security:
 *       - BotApiKey: []
 *     parameters:
 *       - in: query
 *         name: lang
 *         schema: { type: string, pattern: '^[a-z]{2,3}$' }
 *     responses:
 *       200:
 *         description: Map of langCode to key-value pairs.
 */
systemTextRouter.get(
  '/',
  botRateLimiter,
  authenticateBot,
  validate(botSystemTextsQuerySchema, 'query'),
  getForBot
);

export default systemTextRouter;
