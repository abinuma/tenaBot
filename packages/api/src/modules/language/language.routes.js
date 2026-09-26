import { Router } from 'express';
import { authenticateBot } from '../../middleware/authenticate.js';
import { botRateLimiter } from '../../middleware/rateLimiter.js';
import { listActive } from './language.controller.js';

const languageRouter = Router();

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
