import { created, noContent, success } from '../../utils/apiResponse.js';
import languageService from './language.service.js';

export async function listActive(_req, res, next) {
  try { success(res, await languageService.listActive()); }
  catch (err) { next(err); }
}
export async function listAll(_req, res, next) {
  try { success(res, await languageService.listAll()); }
  catch (err) { next(err); }
}
export async function create(req, res, next) {
  try { created(res, await languageService.create(req.validated.body, req.staff.id)); }
  catch (err) { next(err); }
}
export async function update(req, res, next) {
  try { success(res, await languageService.update(req.validated.params.code, req.validated.body, req.staff.id)); }
  catch (err) { next(err); }
}
export async function remove(req, res, next) {
  try {
    await languageService.remove(req.validated.params.code, req.staff.id);
    noContent(res);
  } catch (err) { next(err); }
}
