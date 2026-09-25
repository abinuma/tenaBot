import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validate from '../../middleware/validate.js';
import {
  create,
  list,
  setActive,
  update,
  updatePassword,
} from './staff.controller.js';
import {
  createStaffSchema,
  listStaffSchema,
  staffIdParamsSchema,
  updateStaffActiveSchema,
  updateStaffPasswordSchema,
  updateStaffSchema,
} from './staff.validation.js';

const staffRouter = Router();

staffRouter.use(authenticate, authorize('SUPER_ADMIN'));

staffRouter.get('/', validate(listStaffSchema, 'query'), list);
staffRouter.post('/', validate(createStaffSchema), create);
staffRouter.put('/:id', validate(staffIdParamsSchema, 'params'), validate(updateStaffSchema), update);
staffRouter.patch(
  '/:id/active',
  validate(staffIdParamsSchema, 'params'),
  validate(updateStaffActiveSchema),
  setActive
);
staffRouter.put(
  '/:id/password',
  validate(staffIdParamsSchema, 'params'),
  validate(updateStaffPasswordSchema),
  updatePassword
);

export default staffRouter;
