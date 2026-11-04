import { Router } from 'express';
import { authenticate, authenticateBot } from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import { questionRateLimiter } from '../../middleware/rateLimiter.js';
import validate from '../../middleware/validate.js';
import { create, disclaimer, get, list, respond } from './question.controller.js';
import {
  createQuestionSchema,
  createResponseSchema,
  listQuestionsSchema,
  questionIdParamsSchema,
} from './question.validation.js';

const questionRouter = Router();

// Bot-facing: user submits a question (rate-limited per user at 10/min)
/**
 * @openapi
 * /api/v1/questions:
 *   post:
 *     tags: [Questions]
 *     summary: Ask a question as a Telegram user
 *     description: >
 *       Records a question for a registered user in PENDING status and writes a
 *       `QUESTION_CREATED` audit entry. The user must already be registered, and
 *       `langCode` must reference an active language. An optional categoryId links
 *       a topic question/idea to the topic with its submission option enabled (or a legacy
 *       special action category). Rate limited to 10 requests
 *       per minute per Telegram user.
 *     security:
 *       - BotApiKey: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/QuestionCreateRequest'
 *     responses:
 *       201:
 *         description: The created question.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/QuestionEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 *       429:
 *         $ref: '#/components/responses/RateLimited'
 */
questionRouter.post(
  '/',
  authenticateBot,
  validate(createQuestionSchema),
  questionRateLimiter,
  create
);

// Admin-facing: list questions (filterable by status, sorted oldest-first)
const manageQuestions = [authenticate, authorize('SUPPORT_AGENT', 'SUPER_ADMIN')];

/**
 * @openapi
 * /api/v1/questions/disclaimer:
 *   get:
 *     tags: [Questions]
 *     summary: Get the configured health disclaimer
 *     description: Returns the exact disclaimer appended to staff responses. Requires SUPPORT_AGENT or SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Configured disclaimer text.
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 */
questionRouter.get('/disclaimer', ...manageQuestions, disclaimer);

/**
 * @openapi
 * /api/v1/questions:
 *   get:
 *     tags: [Questions]
 *     summary: List questions
 *     description: >
 *       Paginated support queue, oldest question first, optionally filtered by
 *       status. Requires SUPPORT_AGENT or SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/QuestionStatusQueryParam'
 *       - $ref: '#/components/parameters/PageParam'
 *       - $ref: '#/components/parameters/LimitParam'
 *     responses:
 *       200:
 *         description: A page of questions.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/QuestionListEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 */
questionRouter.get('/', ...manageQuestions, validate(listQuestionsSchema, 'query'), list);

// Admin-facing: get a single question with responses
/**
 * @openapi
 * /api/v1/questions/{id}:
 *   get:
 *     tags: [Questions]
 *     summary: Get a question
 *     description: >
 *       Returns one question with its user reference and all staff responses.
 *       Requires SUPPORT_AGENT or SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdParam'
 *     responses:
 *       200:
 *         description: The requested question.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/QuestionEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
questionRouter.get('/:id', ...manageQuestions, validate(questionIdParamsSchema, 'params'), get);

// Admin-facing: respond to a question
/**
 * @openapi
 * /api/v1/questions/{id}/response:
 *   post:
 *     tags: [Questions]
 *     summary: Answer a question
 *     description: >
 *       Stores the answer, moves the question to ANSWERED, writes a
 *       `QUESTION_RESPONDED` audit entry and sends the answer to the Telegram user
 *       with the configured health disclaimer appended. Questions can only be
 *       answered once. Requires SUPPORT_AGENT or SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdParam'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/QuestionRespondRequest'
 *     responses:
 *       200:
 *         description: The answered question together with the new response.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/QuestionAnswerResultEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
questionRouter.post(
  '/:id/response',
  ...manageQuestions,
  validate(questionIdParamsSchema, 'params'),
  validate(createResponseSchema),
  respond
);

export default questionRouter;
