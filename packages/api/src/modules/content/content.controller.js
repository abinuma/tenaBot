import { created, noContent, paginated, success } from '../../utils/apiResponse.js';
import contentService from './content.service.js';

export async function listPublished(req, res, next) {
  try {
    const result = await contentService.listPublished(req.validated.query);
    paginated(res, result.content, result.pagination);
  } catch (err) {
    next(err);
  }
}

export async function list(req, res, next) {
  try {
    const result = await contentService.list(req.validated.query);
    paginated(res, result.content, result.pagination);
  } catch (err) {
    next(err);
  }
}

export async function get(req, res, next) {
  try {
    success(res, await contentService.get(req.validated.params.id));
  } catch (err) {
    next(err);
  }
}

export async function create(req, res, next) {
  try {
    created(res, await contentService.create(req.validated.body, req.staff.id));
  } catch (err) {
    next(err);
  }
}

export async function update(req, res, next) {
  try {
    success(
      res,
      await contentService.update(req.validated.params.id, req.validated.body, req.staff.id)
    );
  } catch (err) {
    next(err);
  }
}

export async function updateStatus(req, res, next) {
  try {
    success(
      res,
      await contentService.updateStatus(req.validated.params.id, req.validated.body.status, req.staff)
    );
  } catch (err) {
    next(err);
  }
}

export async function remove(req, res, next) {
  try {
    await contentService.remove(req.validated.params.id, req.staff.id);
    noContent(res);
  } catch (err) {
    next(err);
  }
}
