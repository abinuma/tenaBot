import { created, paginated, success } from '../../utils/apiResponse.js';
import config from '../../config/index.js';
import questionService from './question.service.js';

export async function create(req, res, next) {
  try {
    const question = await questionService.create(req.validated.body);
    created(res, question);
  } catch (err) {
    next(err);
  }
}

export async function list(req, res, next) {
  try {
    const result = await questionService.list(req.validated.query);
    paginated(res, result.questions, result.pagination);
  } catch (err) {
    next(err);
  }
}

export async function get(req, res, next) {
  try {
    success(res, await questionService.get(req.validated.params.id));
  } catch (err) {
    next(err);
  }
}

export async function respond(req, res, next) {
  try {
    success(
      res,
      await questionService.respond(req.validated.params.id, req.validated.body.body, req.staff)
    );
  } catch (err) {
    next(err);
  }
}

export function disclaimer(_req, res) {
  success(res, { disclaimer: config.health.disclaimer });
}
