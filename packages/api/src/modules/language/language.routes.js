import { Router } from 'express';
import { authenticate, authenticateBot } from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import { botRateLimiter } from '../../middleware/rateLimiter.js';
import { listActive, listAll } from './language.controller.js';

const languageRouter = Router();

/**
 * @openapi
 * /api/v1/languages/admin:
 *   get:
 *     tags: [Languages]
 *     summary: List all configured languages for staff
 *     description: Read-only language directory, including inactive languages. Requires SUPER_ADMIN, CONTENT_MANAGER, TRANSLATOR, HEALTH_REVIEWER or ANALYST.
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
