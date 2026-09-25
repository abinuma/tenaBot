import { Router } from 'express';
import { authenticate, authenticateBot } from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import { questionRateLimiter } from '../../middleware/rateLimiter.js';
import validate from '../../middleware/validate.js';
import { create, get, list, respond } from './question.controller.js';
import {
  createQuestionSchema,
  createResponseSchema,
  listQuestionsSchema,
  questionIdParamsSchema,
} from './question.validation.js';

const questionRouter = Router();

// Bot-facing: user submits a question (rate-limited per user at 10/min)
questionRouter.post(
  '/',
  questionRateLimiter,
  authenticateBot,
  validate(createQuestionSchema),
  create
);

// Admin-facing: list questions (filterable by status, sorted oldest-first)
const manageQuestions = [authenticate, authorize('SUPPORT_AGENT', 'SUPER_ADMIN')];

questionRouter.get(
  '/',
  ...manageQuestions,
  validate(listQuestionsSchema, 'query'),
  list
);

// Admin-facing: get a single question with responses
questionRouter.get(
  '/:id',
  ...manageQuestions,
  validate(questionIdParamsSchema, 'params'),
  get
);

// Admin-facing: respond to a question
questionRouter.post(
  '/:id/response',
  ...manageQuestions,
  validate(questionIdParamsSchema, 'params'),
  validate(createResponseSchema),
  respond
);

export default questionRouter;
