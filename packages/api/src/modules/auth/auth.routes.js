import { Router } from 'express';
import { loginRateLimiter } from '../../middleware/rateLimiter.js';
import validate from '../../middleware/validate.js';
import { login, logout, refresh } from './auth.controller.js';
import { loginSchema, logoutSchema, refreshSchema } from './auth.validation.js';

const authRouter = Router();

authRouter.post('/login', loginRateLimiter, validate(loginSchema), login);
authRouter.post('/refresh', loginRateLimiter, validate(refreshSchema), refresh);
authRouter.post('/logout', loginRateLimiter, validate(logoutSchema), logout);

export default authRouter;
