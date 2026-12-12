import { Router } from 'express';
import { authenticateBot } from '../../middleware/authenticate.js';
import { botRateLimiter, userRegisterRateLimiter } from '../../middleware/rateLimiter.js';
import validate from '../../middleware/validate.js';
import { getProfile, register, resetProfile, updateProfile } from './user.controller.js';
import {
  registerUserSchema,
  telegramChatIdParamsSchema,
  updateProfileSchema,
} from './user.validation.js';

const userRouter = Router();

/**
 * @openapi
 * /api/v1/users/register:
 *   post:
 *     tags: [Users]
 *     summary: Register or update a Telegram user
 *     description: >
 *       Upserts the user for the given chat ID, creating the profile as `null` on
 *       first contact and updating `langCode` on later calls. Optional Telegram
 *       profile fields (`telegramUserId`, `telegramUsername`, `firstName`,
 *       `lastName`) are persisted when supplied by the bot. `langCode` must
 *       reference an active language. Rate limited to 30 requests per minute per IP.
 *     security:
 *       - BotApiKey: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UserRegisterRequest'
 *     responses:
 *       201:
 *         description: The registered user.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UserEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       429:
 *         $ref: '#/components/responses/RateLimited'
 */
userRouter.post('/register', userRegisterRateLimiter, authenticateBot, validate(registerUserSchema), register);
/**
 * @openapi
 * /api/v1/users/{telegramChatId}/profile:
 *   get:
 *     tags: [Users]
 *     summary: Get a user profile
 *     description: >
 *       Returns the user for the chat ID, including the profile when one exists.
 *       Rate limited to 100 requests per minute per IP.
 *     security:
 *       - BotApiKey: []
 *     parameters:
 *       - $ref: '#/components/parameters/TelegramChatIdParam'
 *     responses:
 *       200:
 *         description: The user and its profile.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UserEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 *       429:
 *         $ref: '#/components/responses/RateLimited'
 */
userRouter.get(
  '/:telegramChatId/profile',
  botRateLimiter,
  authenticateBot,
  validate(telegramChatIdParamsSchema, 'params'),
  getProfile
);
/**
 * @openapi
 * /api/v1/users/{telegramChatId}/profile:
 *   patch:
 *     tags: [Users]
 *     summary: Update a user profile
 *     description: >
 *       Upserts the profile fields of a registered user. `age` and `religion` must
 *       reference active options from `/api/v1/profile-options/age-groups` and
 *       `/api/v1/profile-options/religions`; `gender` accepts `male` or `female`.
 *       Send `null` to clear a field. At least one of `age`, `gender`, or `religion`
 *       must be provided. Rate
 *       limited to 100 requests per minute per IP.
 *     security:
 *       - BotApiKey: []
 *     parameters:
 *       - $ref: '#/components/parameters/TelegramChatIdParam'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UserProfileUpdateRequest'
 *     responses:
 *       200:
 *         description: The updated user and profile.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UserEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 *       429:
 *         $ref: '#/components/responses/RateLimited'
 */
userRouter.patch(
  '/:telegramChatId/profile',
  botRateLimiter,
  authenticateBot,
  validate(telegramChatIdParamsSchema, 'params'),
  validate(updateProfileSchema),
  updateProfile
);

userRouter.delete(
  '/:telegramChatId/profile',
  botRateLimiter,
  authenticateBot,
  validate(telegramChatIdParamsSchema, 'params'),
  resetProfile
);

export default userRouter;
