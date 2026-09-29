import { success } from '../../utils/apiResponse.js';
import { created, noContent } from '../../utils/apiResponse.js';
import profileOptionService from './profile-option.service.js';

export async function listActive(req, res, next) {
  try {
    success(res, await profileOptionService.listActive(req.profileOptionType, req.validated.query.lang));
  } catch (error) { next(error); }
}

export async function listAll(req, res, next) {
  try { success(res, await profileOptionService.list(req.profileOptionType)); }
  catch (error) { next(error); }
}

export async function create(req, res, next) {
  try { created(res, await profileOptionService.create(req.profileOptionType, req.validated.body, req.staff.id)); }
  catch (error) { next(error); }
}

export async function update(req, res, next) {
  try {
    const { id } = req.validated.params;
    success(res, await profileOptionService.update(req.profileOptionType, id, req.validated.body, req.staff.id));
  } catch (error) { next(error); }
}

export async function remove(req, res, next) {
  try {
    const { id } = req.validated.params;
    await profileOptionService.remove(req.profileOptionType, id, req.staff.id);
    noContent(res);
  } catch (error) { next(error); }
}
