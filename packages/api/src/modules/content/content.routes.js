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

contentRouter.get(
  '/published',
  botRateLimiter,
  authenticateBot,
  validate(getPublishedContentSchema, 'query'),
  listPublished
);

contentRouter.get('/', ...manageContent, validate(listContentSchema, 'query'), list);
contentRouter.post('/', ...manageContent, validate(createContentSchema), create);
contentRouter.get('/:id', ...manageContent, validate(contentIdParamsSchema, 'params'), get);
contentRouter.put(
  '/:id',
  ...manageContent,
  validate(contentIdParamsSchema, 'params'),
  validate(updateContentSchema),
  update
);
contentRouter.put(
  '/:id/status',
  authenticate,
  validate(contentIdParamsSchema, 'params'),
  validate(updateContentStatusSchema),
  updateStatus
);
contentRouter.delete('/:id', ...manageContent, validate(contentIdParamsSchema, 'params'), remove);

export default contentRouter;
