import { Router } from 'express';
import { authenticate, authenticateBot } from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import { botRateLimiter } from '../../middleware/rateLimiter.js';
import validate from '../../middleware/validate.js';
import { getForBot, list, update } from './app-download-setting.controller.js';
import {
  appDownloadSettingsParamsSchema,
  appDownloadSettingsQuerySchema,
  updateAppDownloadSettingsSchema,
} from './app-download-setting.validation.js';

const router = Router();
const manage = [authenticate, authorize('SUPER_ADMIN', 'CONTENT_MANAGER')];

/**
 * @openapi
 * /api/v1/app-download-settings/admin:
 *   get:
 *     tags: [App download]
 *     summary: List app download copy by language
 *     description: Requires SUPER_ADMIN or CONTENT_MANAGER.
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Configured localized app download messages and button labels.
 */
router.get('/admin', ...manage, list);
/**
 * @openapi
 * /api/v1/app-download-settings/admin/{langCode}/{audienceGender}:
 *   put:
 *     tags: [App download]
 *     summary: Create or update app download copy for a language and sex
 *     description: Requires SUPER_ADMIN or CONTENT_MANAGER.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: langCode
 *         required: true
 *         schema: { type: string, pattern: '^[a-z]{2,3}$' }
 *       - in: path
 *         name: audienceGender
 *         required: true
 *         schema: { type: string, enum: [male, female] }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: false
 *             required: [prompt, appStoreLabel, playStoreLabel]
 *             properties:
 *               prompt: { type: string, minLength: 1, maxLength: 500 }
 *               appStoreLabel: { type: string, minLength: 1, maxLength: 50 }
 *               playStoreLabel: { type: string, minLength: 1, maxLength: 50 }
 *     responses:
 *       200:
 *         description: Saved localized app download copy.
 */
router.put(
  '/admin/:langCode/:audienceGender',
  ...manage,
  validate(appDownloadSettingsParamsSchema, 'params'),
  validate(updateAppDownloadSettingsSchema),
  update
);
/**
 * @openapi
 * /api/v1/app-download-settings:
 *   get:
 *     tags: [App download]
 *     summary: Get localized app download copy
 *     description: Bot endpoint. Falls back to English if the requested language has no configured copy.
 *     security:
 *       - BotApiKey: []
 *     parameters:
 *       - in: query
 *         name: lang
 *         required: true
 *         schema: { type: string, pattern: '^[a-z]{2,3}$' }
 *       - in: query
 *         name: gender
 *         required: true
 *         schema: { type: string, enum: [generic, male, female] }
 *     responses:
 *       200:
 *         description: App download message and store button labels.
 */
router.get(
  '/',
  botRateLimiter,
  authenticateBot,
  validate(appDownloadSettingsQuerySchema, 'query'),
  getForBot
);

export default router;
