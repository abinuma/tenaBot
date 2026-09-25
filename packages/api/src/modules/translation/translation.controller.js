import { created, noContent, paginated, success } from '../../utils/apiResponse.js';
import translationService from './translation.service.js';

export async function list(req, res, next) {
  try {
    const result = await translationService.list(
      req.validated.params.contentId,
      req.validated.query
    );
    paginated(res, result.translations, result.pagination);
  } catch (err) {
    next(err);
  }
}

export async function get(req, res, next) {
  try {
    const { contentId, langCode } = req.validated.params;
    success(res, await translationService.get(contentId, langCode));
  } catch (err) {
    next(err);
  }
}

export async function create(req, res, next) {
  try {
    created(
      res,
      await translationService.create(req.validated.params.contentId, req.validated.body, req.staff)
    );
  } catch (err) {
    next(err);
  }
}

export async function update(req, res, next) {
  try {
    const { contentId, langCode } = req.validated.params;
    success(
      res,
      await translationService.update(contentId, langCode, req.validated.body, req.staff)
    );
  } catch (err) {
    next(err);
  }
}

export async function updateStatus(req, res, next) {
  try {
    const { contentId, langCode } = req.validated.params;
    success(
      res,
      await translationService.updateStatus(
        contentId,
        langCode,
        req.validated.body.status,
        req.staff
      )
    );
  } catch (err) {
    next(err);
  }
}

export async function remove(req, res, next) {
  try {
    const { contentId, langCode } = req.validated.params;
    await translationService.remove(contentId, langCode, req.staff);
    noContent(res);
  } catch (err) {
    next(err);
  }
}
