import { Router } from 'express';
import { authenticate, authenticateBot } from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import { botRateLimiter } from '../../middleware/rateLimiter.js';
import { create, listActive, listAll, remove, update } from './language.controller.js';
import validate from '../../middleware/validate.js';
import { createLanguageSchema, languageCodeParamsSchema, updateLanguageSchema } from './language.validation.js';

const languageRouter = Router();

/**
 * @openapi
 * /api/v1/languages/admin:
 *   get:
 *     tags: [Languages]
 *     summary: List all configured languages for staff
 *     description: Language directory, including inactive languages. List access requires staff roles; create, update and delete require SUPER_ADMIN or CONTENT_MANAGER.
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Configured language list.
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 */
languageRouter.get(
  '/admin',
  authenticate,
  authorize('SUPER_ADMIN', 'CONTENT_MANAGER', 'TRANSLATOR', 'HEALTH_REVIEWER', 'ANALYST'),
  listAll
);

const manageLanguages = [authenticate, authorize('SUPER_ADMIN', 'CONTENT_MANAGER')];
languageRouter.post('/', ...manageLanguages, validate(createLanguageSchema), create);
languageRouter.put(
  '/:code',
  ...manageLanguages,
  validate(languageCodeParamsSchema, 'params'),
  validate(updateLanguageSchema),
  update
);
languageRouter.delete('/:code', ...manageLanguages, validate(languageCodeParamsSchema, 'params'), remove);

/**
 * @openapi
 * /api/v1/languages:
 *   get:
 *     tags: [Languages]
 *     summary: List active languages
 *     description: >
 *       Returns every language flagged active, ordered by code. Used by the bot to
 *       build the language menu. Rate limited to 100 requests per minute per IP.
 *     security:
 *       - BotApiKey: []
 *     responses:
 *       200:
 *         description: Active languages.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/LanguageListEnvelope'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       429:
 *         $ref: '#/components/responses/RateLimited'
 */
languageRouter.get('/', botRateLimiter, authenticateBot, listActive);

export default languageRouter;
