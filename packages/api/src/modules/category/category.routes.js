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
  update,
  updateTranslation,
} from './category.controller.js';
import {
  categoryIdParamsSchema,
  categoryTranslationParamsSchema,
  createCategorySchema,
  createTranslationSchema,
  getLocalizedCategoriesSchema,
  updateCategorySchema,
  updateTranslationSchema,
} from './category.validation.js';

const categoryRouter = Router();
const manageCategory = [authenticate, authorize('CONTENT_MANAGER', 'SUPER_ADMIN')];

categoryRouter.get('/', botRateLimiter, authenticateBot, validate(getLocalizedCategoriesSchema, 'query'), listLocalized);

categoryRouter.get('/admin', ...manageCategory, list);
categoryRouter.post('/', ...manageCategory, validate(createCategorySchema), create);
categoryRouter.get('/:id', ...manageCategory, validate(categoryIdParamsSchema, 'params'), get);
categoryRouter.put(
  '/:id',
  ...manageCategory,
  validate(categoryIdParamsSchema, 'params'),
  validate(updateCategorySchema),
  update
);
categoryRouter.delete('/:id', ...manageCategory, validate(categoryIdParamsSchema, 'params'), remove);
categoryRouter.post(
  '/:id/translations',
  ...manageCategory,
  validate(categoryIdParamsSchema, 'params'),
  validate(createTranslationSchema),
  createTranslation
);
categoryRouter.put(
  '/:id/translations/:langCode',
  ...manageCategory,
  validate(categoryTranslationParamsSchema, 'params'),
  validate(updateTranslationSchema),
  updateTranslation
);
categoryRouter.delete(
  '/:id/translations/:langCode',
  ...manageCategory,
  validate(categoryTranslationParamsSchema, 'params'),
  removeTranslation
);

export default categoryRouter;
