import { created, noContent, paginated, success } from '../../utils/apiResponse.js';
import staffService from './staff.service.js';

export async function list(req, res, next) {
  try {
    const result = await staffService.list(req.validated.query);
    paginated(res, result.staff, result.pagination);
  } catch (err) {
    next(err);
  }
}

export async function create(req, res, next) {
  try {
    const staff = await staffService.create(req.validated.body, req.staff.id);
    created(res, staff);
  } catch (err) {
    next(err);
  }
}

export async function update(req, res, next) {
  try {
    const staff = await staffService.update(req.validated.params.id, req.validated.body, req.staff.id);
    success(res, staff);
  } catch (err) {
    next(err);
  }
}

export async function setActive(req, res, next) {
  try {
    const staff = await staffService.setActive(
      req.validated.params.id,
      req.validated.body.isActive,
      req.staff.id
    );
    success(res, staff);
  } catch (err) {
    next(err);
  }
}

export async function updatePassword(req, res, next) {
  try {
    await staffService.updatePassword(req.validated.params.id, req.validated.body.password, req.staff.id);
    noContent(res);
  } catch (err) {
    next(err);
  }
}

export async function generateMagicLink(req, res, next) {
  try {
    const magicLink = await staffService.generateMagicLink(req.validated.params.id, req.staff.id);
    success(res, magicLink);
  } catch (err) {
    next(err);
  }
}

export async function revokeSessions(req, res, next) {
  try {
    const result = await staffService.revokeSessions(req.validated.params.id, req.staff.id);
    success(res, result);
  } catch (err) {
    next(err);
  }
}
