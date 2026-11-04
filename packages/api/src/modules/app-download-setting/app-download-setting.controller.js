import { success } from '../../utils/apiResponse.js';
import service from './app-download-setting.service.js';

export async function list(_req, res, next) {
  try {
    success(res, await service.list());
  } catch (error) {
    next(error);
  }
}

export async function getForBot(req, res, next) {
  try {
    success(
      res,
      await service.getForLanguage(req.validated.query.lang, req.validated.query.gender)
    );
  } catch (error) {
    next(error);
  }
}

export async function update(req, res, next) {
  try {
    success(
      res,
      await service.update(
        req.validated.params.langCode,
        req.validated.params.audienceGender,
        req.validated.body,
        req.staff.id
      )
    );
  } catch (error) {
    next(error);
  }
}
