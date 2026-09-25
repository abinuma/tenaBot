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

// Translators, Content Managers, and Super Admins can manage translations
const manageTranslation = [
  authenticate,
  authorize('TRANSLATOR', 'HEALTH_REVIEWER', 'CONTENT_MANAGER', 'SUPER_ADMIN'),
];

// Status changes require authenticate only — role checked per transition in service
const statusChange = [authenticate];

// List all translations for a content item
translationRouter.get(
  '/content/:contentId',
  ...manageTranslation,
  validate(contentIdParamsSchema, 'params'),
  validate(listTranslationsSchema, 'query'),
  list
);

// Get a specific translation by content + langCode
translationRouter.get(
  '/content/:contentId/:langCode',
  ...manageTranslation,
  validate(translationParamsSchema, 'params'),
  get
);

// Create a new translation for a content item
translationRouter.post(
  '/content/:contentId',
  ...manageTranslation,
  validate(contentIdParamsSchema, 'params'),
  validate(createTranslationSchema),
  create
);

// Update translation content
translationRouter.put(
  '/content/:contentId/:langCode',
  ...manageTranslation,
  validate(translationParamsSchema, 'params'),
  validate(updateTranslationSchema),
  update
);

// Update translation status (workflow transition)
translationRouter.put(
  '/content/:contentId/:langCode/status',
  ...statusChange,
  validate(translationParamsSchema, 'params'),
  validate(updateTranslationStatusSchema),
  updateStatus
);

// Delete a translation
translationRouter.delete(
  '/content/:contentId/:langCode',
  ...manageTranslation,
  validate(translationParamsSchema, 'params'),
  remove
);

export default translationRouter;
