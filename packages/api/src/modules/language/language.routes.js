import { Router } from 'express';
import { authenticateBot } from '../../middleware/authenticate.js';
import { botRateLimiter } from '../../middleware/rateLimiter.js';
import { listActive } from './language.controller.js';

const languageRouter = Router();

languageRouter.get('/', botRateLimiter, authenticateBot, listActive);

export default languageRouter;
