import { Router } from 'express';
import { authenticate, authenticateBot } from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import { botRateLimiter } from '../../middleware/rateLimiter.js';
import validate from '../../middleware/validate.js';
import {
  create,
  get,
  list,
  listPublished,
  remove,
  update,
  updateStatus,
} from './content.controller.js';
import {
  contentIdParamsSchema,
  createContentSchema,
  getPublishedContentSchema,
  listContentSchema,
  updateContentSchema,
  updateContentStatusSchema,
} from './content.validation.js';

const contentRouter = Router();
const manageContent = [authenticate, authorize('CONTENT_MANAGER', 'SUPER_ADMIN')];
const readContent = [authenticate, authorize('CONTENT_MANAGER', 'HEALTH_REVIEWER', 'TRANSLATOR', 'SUPER_ADMIN')];

/**
 * @openapi
 * /api/v1/content/published:
 *   get:
 *     tags: [Content]
 *     summary: List published content for the bot
 *     description: >
 *       Returns PUBLISHED articles or introductory content with a PUBLISHED translation in
 *       the requested language, newest publication first. Supply one categoryId,
 *       comma-separated categoryIds, or rootContent=true for global root introductions. The language must
 *       reference an active language. Rate limited to 100 requests per minute per IP.
 *     security:
 *       - BotApiKey: []
 *     parameters:
 *       - name: categoryId
 *         in: query
 *         required: false
 *         schema:
 *           type: string
 *           format: uuid
 *       - name: categoryIds
 *         in: query
 *         required: false
 *         description: Comma-separated category UUIDs.
 *         schema:
 *           type: string
 *       - name: contentType
 *         in: query
 *         required: false
 *         schema:
 *           type: string
 *           enum: [ARTICLE, INTRODUCTION]
 *       - name: rootContent
 *         in: query
 *         required: false
 *         schema:
 *           type: string
 *           enum: ['true']
 *       - $ref: '#/components/parameters/LangParam'
 *       - $ref: '#/components/parameters/PageParam'
 *       - $ref: '#/components/parameters/LimitParam'
 *     responses:
 *       200:
 *         description: A page of published content.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PublishedContentListEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       429:
 *         $ref: '#/components/responses/RateLimited'
 */
contentRouter.get(
  '/published',
  botRateLimiter,
  authenticateBot,
  validate(getPublishedContentSchema, 'query'),
  listPublished
);

/**
 * @openapi
 * /api/v1/content:
 *   get:
 *     tags: [Content]
 *     summary: List all content
 *     description: >
 *       Admin listing of every content item regardless of status, most recently
 *       updated first, each with its category reference and all translations.
 *       An optional categoryId scopes the result to a leaf topic for translation
 *       work from that category's detail page. An optional contentType filters
 *       to ARTICLE or INTRODUCTION records. contentStatus filters the original
 *       content status. translationStatus filters non-original translations.
 *       When both status filters are supplied, either status may match. A
 *       translationLangCode matches the original language or any translation
 *       language and is combined with the status filters using AND.
 *       Requires CONTENT_MANAGER, HEALTH_REVIEWER, TRANSLATOR or SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/CategoryIdQueryParam'
 *       - name: contentType
 *         in: query
 *         required: false
 *         schema:
 *           type: string
 *           enum: [ARTICLE, INTRODUCTION]
 *       - name: contentStatus
 *         in: query
 *         required: false
 *         schema:
 *           type: string
 *           enum: [DRAFT, PUBLISHED, UNPUBLISHED]
 *       - name: translationStatus
 *         in: query
 *         required: false
 *         schema:
 *           type: string
 *           enum: [PUBLISHED, UNPUBLISHED]
 *       - name: translationLangCode
 *         in: query
 *         required: false
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/PageParam'
 *       - $ref: '#/components/parameters/LimitParam'
 *     responses:
 *       200:
 *         description: A page of content items.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ContentListEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 */
contentRouter.get('/', ...readContent, validate(listContentSchema, 'query'), list);
/**
 * @openapi
 * /api/v1/content:
 *   post:
 *     tags: [Content]
 *     summary: Create content
 *     description: >
 *       Creates a DRAFT article for a leaf topic or introductory content at any topic level,
 *       authored by the calling staff member, with at least one translation whose language codes must be unique, and writes a
 *       `CONTENT_CREATED` audit entry. Requires CONTENT_MANAGER or SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ContentCreateRequest'
 *     responses:
 *       201:
 *         description: The created content item.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ContentEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 */
contentRouter.post('/', ...manageContent, validate(createContentSchema), create);
/**
 * @openapi
 * /api/v1/content/{id}:
 *   get:
 *     tags: [Content]
 *     summary: Get a content item
 *     description: >
 *       Returns one content item with its category reference and all translations.
 *       Requires CONTENT_MANAGER, HEALTH_REVIEWER, TRANSLATOR or SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdParam'
 *     responses:
 *       200:
 *         description: The requested content item.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ContentEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
contentRouter.get('/:id', ...readContent, validate(contentIdParamsSchema, 'params'), get);
/**
 * @openapi
 * /api/v1/content/{id}:
 *   put:
 *     tags: [Content]
 *     summary: Update a content item
 *     description: >
 *       Reassigns the content to another category and writes a `CONTENT_UPDATED`
 *       audit entry with the changed fields. Translations are managed through the
 *       translations endpoints. At least one field must be provided. Requires
 *       CONTENT_MANAGER or SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdParam'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ContentUpdateRequest'
 *     responses:
 *       200:
 *         description: The updated content item.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ContentEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
contentRouter.put(
  '/:id',
  ...manageContent,
  validate(contentIdParamsSchema, 'params'),
  validate(updateContentSchema),
  update
);
/**
 * @openapi
 * /api/v1/content/{id}/status:
 *   put:
 *     tags: [Content]
 *     summary: Publish or unpublish content
 *     description: >
 *       Applies a publication status transition and writes a `CONTENT_STATUS_CHANGED`
 *       audit entry. Only a SUPER_ADMIN may publish or unpublish content:
 *
 *       | From | To | Role |
 *       | --- | --- | --- |
 *       | DRAFT | PUBLISHED | SUPER_ADMIN |
 *       | UNPUBLISHED | PUBLISHED | SUPER_ADMIN |
 *       | PUBLISHED | UNPUBLISHED | SUPER_ADMIN |
 *
 *       Publishing records `publishedAt` and publishes the original-language
 *       version. Other language versions are published independently. Editing
 *       the original content returns it to DRAFT and marks its source version
 *       unpublished.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdParam'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ContentStatusUpdateRequest'
 *     responses:
 *       200:
 *         description: The content item after the transition.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ContentEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
contentRouter.put(
  '/:id/status',
  authenticate,
  validate(contentIdParamsSchema, 'params'),
  validate(updateContentStatusSchema),
  updateStatus
);
/**
 * @openapi
 * /api/v1/content/{id}:
 *   delete:
 *     tags: [Content]
 *     summary: Delete a content item
 *     description: >
 *       Deletes the content item with all of its translations and writes a
 *       `CONTENT_DELETED` audit entry. Requires CONTENT_MANAGER or SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdParam'
 *     responses:
 *       204:
 *         description: The content item was deleted.
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
contentRouter.delete('/:id', ...manageContent, validate(contentIdParamsSchema, 'params'), remove);

export default contentRouter;
