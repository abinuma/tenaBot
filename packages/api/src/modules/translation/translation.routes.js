import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validate from '../../middleware/validate.js';
import { create, get, list, remove, update, updateStatus } from './translation.controller.js';
import {
  contentIdParamsSchema,
  createTranslationSchema,
  listTranslationsSchema,
  translationParamsSchema,
  updateTranslationSchema,
  updateTranslationStatusSchema,
} from './translation.validation.js';

const translationRouter = Router();

// Translators, Content Managers, and Super Admins can manage translations.
// Translator writes are additionally limited to languages assigned by a Super Admin.
const manageTranslation = [
  authenticate,
  authorize('TRANSLATOR', 'HEALTH_REVIEWER', 'CONTENT_MANAGER', 'SUPER_ADMIN'),
];

// Status changes require authenticate only — role checked per transition in service
const statusChange = [authenticate];

// List all translations for a content item
/**
 * @openapi
 * /api/v1/translations/content/{contentId}:
 *   get:
 *     tags: [Translations]
 *     summary: List translations of a content item
 *     description: >
 *       Paginated translations of one content item, ordered by language code.
 *       Requires TRANSLATOR, HEALTH_REVIEWER, CONTENT_MANAGER or SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/ContentIdParam'
 *       - $ref: '#/components/parameters/PageParam'
 *       - $ref: '#/components/parameters/LimitParam'
 *     responses:
 *       200:
 *         description: A page of translations.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ContentTranslationListEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
translationRouter.get(
  '/content/:contentId',
  ...manageTranslation,
  validate(contentIdParamsSchema, 'params'),
  validate(listTranslationsSchema, 'query'),
  list
);

// Get a specific translation by content + langCode
/**
 * @openapi
 * /api/v1/translations/content/{contentId}/{langCode}:
 *   get:
 *     tags: [Translations]
 *     summary: Get one translation
 *     description: >
 *       Returns the translation of one content item in one language. Requires
 *       TRANSLATOR, HEALTH_REVIEWER, CONTENT_MANAGER or SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/ContentIdParam'
 *       - $ref: '#/components/parameters/LangCodePathParam'
 *     responses:
 *       200:
 *         description: The requested translation.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ContentTranslationEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
translationRouter.get(
  '/content/:contentId/:langCode',
  ...manageTranslation,
  validate(translationParamsSchema, 'params'),
  get
);

// Create a new translation for a content item
/**
 * @openapi
 * /api/v1/translations/content/{contentId}:
 *   post:
 *     tags: [Translations]
 *     summary: Add a translation
 *     description: >
 *       Creates a DRAFT translation for one language and writes a
 *       `TRANSLATION_CREATED` audit entry. The language must reference an active
 *       language and must not already exist for this content item. Requires
 *       TRANSLATOR, HEALTH_REVIEWER, CONTENT_MANAGER or SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/ContentIdParam'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/TranslationCreateRequest'
 *     responses:
 *       201:
 *         description: The created translation.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ContentTranslationEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 *       409:
 *         $ref: '#/components/responses/Conflict'
 */
translationRouter.post(
  '/content/:contentId',
  ...manageTranslation,
  validate(contentIdParamsSchema, 'params'),
  validate(createTranslationSchema),
  create
);

// Update translation content
/**
 * @openapi
 * /api/v1/translations/content/{contentId}/{langCode}:
 *   put:
 *     tags: [Translations]
 *     summary: Update a translation
 *     description: >
 *       Updates title, body and/or media URL and writes a `TRANSLATION_UPDATED`
 *       audit entry with the changed fields. At least one field must be provided.
 *       Requires TRANSLATOR, HEALTH_REVIEWER, CONTENT_MANAGER or SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/ContentIdParam'
 *       - $ref: '#/components/parameters/LangCodePathParam'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/TranslationUpdateRequest'
 *     responses:
 *       200:
 *         description: The updated translation.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ContentTranslationEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
translationRouter.put(
  '/content/:contentId/:langCode',
  ...manageTranslation,
  validate(translationParamsSchema, 'params'),
  validate(updateTranslationSchema),
  update
);

// Update translation status (workflow transition)
/**
 * @openapi
 * /api/v1/translations/content/{contentId}/{langCode}/status:
 *   put:
 *     tags: [Translations]
 *     summary: Move a translation through the review workflow
 *     description: >
 *       Applies a status transition and writes a `TRANSLATION_STATUS_CHANGED` audit
 *       entry. Only these transitions are allowed, and the calling staff account
 *       must hold one of the listed roles:
 *
 *       | From | To | Roles |
 *       | --- | --- | --- |
 *       | DRAFT | UNDER_REVIEW | TRANSLATOR, SUPER_ADMIN |
 *       | UNDER_REVIEW | APPROVED | HEALTH_REVIEWER, SUPER_ADMIN |
 *       | UNDER_REVIEW | REJECTED (stored as DRAFT) | HEALTH_REVIEWER, SUPER_ADMIN |
 *       | UNDER_REVIEW | PUBLISHED | SUPER_ADMIN |
 *       | APPROVED | PUBLISHED | SUPER_ADMIN |
 *       | PUBLISHED | UNPUBLISHED | SUPER_ADMIN |
 *       | UNPUBLISHED | PUBLISHED | SUPER_ADMIN |
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/ContentIdParam'
 *       - $ref: '#/components/parameters/LangCodePathParam'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/TranslationStatusUpdateRequest'
 *     responses:
 *       200:
 *         description: The translation after the transition.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ContentTranslationEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
translationRouter.put(
  '/content/:contentId/:langCode/status',
  ...statusChange,
  validate(translationParamsSchema, 'params'),
  validate(updateTranslationStatusSchema),
  updateStatus
);

// Delete a translation
/**
 * @openapi
 * /api/v1/translations/content/{contentId}/{langCode}:
 *   delete:
 *     tags: [Translations]
 *     summary: Delete a translation
 *     description: >
 *       Deletes the translation and writes a `TRANSLATION_DELETED` audit entry.
 *       Requires TRANSLATOR, HEALTH_REVIEWER, CONTENT_MANAGER or SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/ContentIdParam'
 *       - $ref: '#/components/parameters/LangCodePathParam'
 *     responses:
 *       204:
 *         description: The translation was deleted.
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
translationRouter.delete(
  '/content/:contentId/:langCode',
  ...manageTranslation,
  validate(translationParamsSchema, 'params'),
  remove
);

export default translationRouter;
