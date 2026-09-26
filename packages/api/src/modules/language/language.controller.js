import { success } from '../../utils/apiResponse.js';
import languageService from './language.service.js';

export async function listActive(req, res, next) {
  try {
    const languages = await languageService.listActive();
    success(res, languages);
  } catch (err) {
    next(err);
  }
}

export async function listAll(_req, res, next) {
  try {
    success(res, await languageService.listAll());
  } catch (err) {
    next(err);
  }
}
