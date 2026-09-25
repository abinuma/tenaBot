import { Router } from 'express';
import { authenticateBot } from '../../middleware/authenticate.js';
import { botRateLimiter, userRegisterRateLimiter } from '../../middleware/rateLimiter.js';
import validate from '../../middleware/validate.js';
import { getProfile, register, updateProfile } from './user.controller.js';
import {
  registerUserSchema,
  telegramChatIdParamsSchema,
  updateProfileSchema,
} from './user.validation.js';

const userRouter = Router();

userRouter.post('/register', userRegisterRateLimiter, authenticateBot, validate(registerUserSchema), register);
userRouter.get(
  '/:telegramChatId/profile',
  botRateLimiter,
  authenticateBot,
  validate(telegramChatIdParamsSchema, 'params'),
  getProfile
);
userRouter.patch(
  '/:telegramChatId/profile',
  botRateLimiter,
  authenticateBot,
  validate(telegramChatIdParamsSchema, 'params'),
  validate(updateProfileSchema),
  updateProfile
);

export default userRouter;
