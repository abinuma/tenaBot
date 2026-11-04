import { Router } from 'express';
import { authenticate, authenticateBot } from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import { botRateLimiter } from '../../middleware/rateLimiter.js';
import validate from '../../middleware/validate.js';
import { getForBot, list, update } from './question-submission-setting.controller.js';
import {
  questionSubmissionSettingsParamsSchema,
  questionSubmissionSettingsQuerySchema,
  updateQuestionSubmissionSettingsSchema,
} from './question-submission-setting.validation.js';

const router = Router();
const manage = [authenticate, authorize('SUPER_ADMIN', 'CONTENT_MANAGER')];

/**
 * @openapi
 * /api/v1/question-submission-settings/admin:
 *   get:
 *     tags: [Question / idea submission]
 *     summary: List configured question / idea submission copy by language
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Localized submission button labels and confirmation messages.
 */
router.get('/admin', ...manage, list);
/**
 * @openapi
 * /api/v1/question-submission-settings/admin/{langCode}:
 *   put:
 *     tags: [Question / idea submission]
 *     summary: Save question / idea submission copy for a language
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: langCode
 *         required: true
 *         schema: { type: string, pattern: '^[a-z]{2,3}$' }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: false
 *             required: [buttonLabel, confirmationMessage]
 *             properties:
 *               buttonLabel: { type: string, minLength: 1, maxLength: 50 }
 *               confirmationMessage: { type: string, minLength: 1, maxLength: 2000 }
 *     responses:
 *       200:
 *         description: Saved submission copy.
 */
router.put(
  '/admin/:langCode',
  ...manage,
  validate(questionSubmissionSettingsParamsSchema, 'params'),
  validate(updateQuestionSubmissionSettingsSchema),
  update
);
/**
 * @openapi
 * /api/v1/question-submission-settings:
 *   get:
 *     tags: [Question / idea submission]
 *     summary: Get localized question / idea submission copy
 *     security:
 *       - BotApiKey: []
 *     parameters:
 *       - in: query
 *         name: lang
 *         required: true
 *         schema: { type: string, pattern: '^[a-z]{2,3}$' }
 *     responses:
 *       200:
 *         description: Localized submission button label and confirmation message.
 */
router.get(
  '/',
  botRateLimiter,
  authenticateBot,
  validate(questionSubmissionSettingsQuerySchema, 'query'),
  getForBot
);

export default router;
