import { Router } from 'express';
import { authenticate, authenticateBot } from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import { botRateLimiter } from '../../middleware/rateLimiter.js';
import validate from '../../middleware/validate.js';
import {
  create,
  createTranslation,
  get,
  list,
  listLocalized,
  remove,
  removeTranslation,
  reorder,
  update,
  updateTranslation,
} from './category.controller.js';
import {
  categoryIdParamsSchema,
  categoryTranslationParamsSchema,
  createCategorySchema,
  createTranslationSchema,
  getLocalizedCategoriesSchema,
  reorderCategoriesSchema,
  updateCategorySchema,
  updateTranslationSchema,
} from './category.validation.js';

const categoryRouter = Router();
const manageCategory = [authenticate, authorize('CONTENT_MANAGER', 'SUPER_ADMIN')];
const readCategory = [authenticate, authorize('CONTENT_MANAGER', 'SUPER_ADMIN', 'TRANSLATOR')];
const manageCategoryTranslation = [authenticate, authorize('CONTENT_MANAGER', 'SUPER_ADMIN', 'TRANSLATOR')];

/**
 * @openapi
 * /api/v1/categories:
 *   get:
 *     tags: [Categories]
 *     summary: List active categories in one language
 *     description: >
 *       Bot-facing listing of active categories that have a translation in the
 *       requested language, ordered by the administrator-defined sibling position.
 *       When telegramChatId is supplied,
 *       each category is filtered against that user’s profile. Parent targeting
 *       validation ensures children cannot broaden an ancestor’s audience;
 *       language translations remain independently available per category.
 *       Rate limited to 100 requests per minute per IP.
 *     security:
 *       - BotApiKey: []
 *     parameters:
 *       - $ref: '#/components/parameters/LangParam'
 *       - $ref: '#/components/parameters/TelegramChatIdQueryParam'
 *     responses:
 *       200:
 *         description: Localized active categories.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/LocalizedCategoryListEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       429:
 *         $ref: '#/components/responses/RateLimited'
 */
categoryRouter.get('/', botRateLimiter, authenticateBot, validate(getLocalizedCategoriesSchema, 'query'), listLocalized);

/**
 * @openapi
 * /api/v1/categories/admin:
 *   get:
 *     tags: [Categories]
 *     summary: List every category
 *     description: >
 *       Admin listing of all topics and subtopics, active or not, ordered by the
 *       administrator-defined sibling position,
 *       with parent references and translations. Translators have read-only
 *       hierarchy access; category structure changes still require
 *       CONTENT_MANAGER or SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: All categories.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CategoryListEnvelope'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 */
categoryRouter.get('/admin', ...readCategory, list);
/**
 * @openapi
 * /api/v1/categories:
 *   post:
 *     tags: [Categories]
 *     summary: Create a category
 *     description: >
 *       Creates the category together with at least one translation, then writes a
 *       `CATEGORY_CREATED` audit entry. Slugs may be reused, and every translation
 *       language code must reference an active language. A child category’s age,
 *       gender and religion targeting must be within its parent’s targeting; an
 *       empty parent targeting dimension is unrestricted. Requires
 *       CONTENT_MANAGER or SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CategoryCreateRequest'
 *     responses:
 *       201:
 *         description: The created category.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CategoryEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 *       409:
 *         $ref: '#/components/responses/Conflict'
 */
categoryRouter.post('/', ...manageCategory, validate(createCategorySchema), create);

/**
 * @openapi
 * /api/v1/categories/reorder:
 *   put:
 *     tags: [Categories]
 *     summary: Reorder sibling categories
 *     description: Replaces the order of every category under one parent (or at the root). Requires CONTENT_MANAGER or SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [parentCategoryId, categoryIds]
 *             properties:
 *               parentCategoryId:
 *                 type: string
 *                 format: uuid
 *                 nullable: true
 *               categoryIds:
 *                 type: array
 *                 minItems: 1
 *                 items: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Sibling order updated.
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 */
categoryRouter.put('/reorder', ...manageCategory, validate(reorderCategoriesSchema), reorder);
/**
 * @openapi
 * /api/v1/categories/{id}:
 *   get:
 *     tags: [Categories]
 *     summary: Get a category
 *     description: Returns one category with all of its translations. Requires CONTENT_MANAGER, TRANSLATOR or SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdParam'
 *     responses:
 *       200:
 *         description: The requested category.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CategoryEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
categoryRouter.get('/:id', ...readCategory, validate(categoryIdParamsSchema, 'params'), get);
/**
 * @openapi
 * /api/v1/categories/{id}:
 *   put:
 *     tags: [Categories]
 *     summary: Update a category
 *     description: >
 *       Updates the slug and/or active flag, then writes a `CATEGORY_UPDATED` audit
 *       entry with the changed fields. At least one field must be provided. A child
 *       category’s age, gender and religion targeting must remain within its
 *       parent’s targeting; an empty parent targeting dimension is unrestricted.
 *       `showQuestionSubmission` adds the configured question/idea button to a topic's
 *       child-topic list and requires at least one active child topic.
 *       Requires CONTENT_MANAGER or SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdParam'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CategoryUpdateRequest'
 *     responses:
 *       200:
 *         description: The updated category.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CategoryEnvelope'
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
categoryRouter.put(
  '/:id',
  ...manageCategory,
  validate(categoryIdParamsSchema, 'params'),
  validate(updateCategorySchema),
  update
);
/**
 * @openapi
 * /api/v1/categories/{id}:
 *   delete:
 *     tags: [Categories]
 *     summary: Delete a category
 *     description: >
 *       Deletes the category with all of its translations and writes a
 *       `CATEGORY_DELETED` audit entry. Categories that still own content cannot
 *       be deleted — deactivate them instead. Requires CONTENT_MANAGER or SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdParam'
 *     responses:
 *       204:
 *         description: The category was deleted.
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
categoryRouter.delete('/:id', ...manageCategory, validate(categoryIdParamsSchema, 'params'), remove);
/**
 * @openapi
 * /api/v1/categories/{id}/translations:
 *   post:
 *     tags: [Categories]
 *     summary: Add a category translation
 *     description: >
 *       Adds the translation for one language code and writes a
 *       `CATEGORY_TRANSLATION_CREATED` audit entry. The category can only have one
 *       translation per language. TRANSLATOR accounts may add only an assigned
 *       active target language; other category mutations remain restricted to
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
 *             $ref: '#/components/schemas/CategoryTranslationInput'
 *     responses:
 *       201:
 *         description: The created translation.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CategoryTranslationEnvelope'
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
categoryRouter.post(
  '/:id/translations',
  ...manageCategoryTranslation,
  validate(categoryIdParamsSchema, 'params'),
  validate(createTranslationSchema),
  createTranslation
);
/**
 * @openapi
 * /api/v1/categories/{id}/translations/{langCode}:
 *   put:
 *     tags: [Categories]
 *     summary: Update a category translation
 *     description: >
 *       Updates the name and/or description of one language and writes a
 *       `CATEGORY_TRANSLATION_UPDATED` audit entry. At least one field must be
 *       provided. Translators may update only translations in their assigned
 *       active target languages. Requires TRANSLATOR, CONTENT_MANAGER or
 *       SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdParam'
 *       - $ref: '#/components/parameters/LangCodePathParam'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CategoryTranslationUpdateRequest'
 *     responses:
 *       200:
 *         description: The updated translation.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CategoryTranslationEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       403:
 *         $ref: '#/components/responses/AuthorizationError'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
categoryRouter.put(
  '/:id/translations/:langCode',
  ...manageCategoryTranslation,
  validate(categoryTranslationParamsSchema, 'params'),
  validate(updateTranslationSchema),
  updateTranslation
);
/**
 * @openapi
 * /api/v1/categories/{id}/translations/{langCode}:
 *   delete:
 *     tags: [Categories]
 *     summary: Delete a category translation
 *     description: >
 *       Removes the translation for one language and writes a
 *       `CATEGORY_TRANSLATION_DELETED` audit entry. Requires CONTENT_MANAGER or
 *       SUPER_ADMIN.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdParam'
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
categoryRouter.delete(
  '/:id/translations/:langCode',
  ...manageCategory,
  validate(categoryTranslationParamsSchema, 'params'),
  removeTranslation
);

export default categoryRouter;
