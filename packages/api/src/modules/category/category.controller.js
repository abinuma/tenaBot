import { created, noContent, success } from '../../utils/apiResponse.js';
import categoryService from './category.service.js';

export async function listLocalized(req, res, next) {
  try {
    const categories = await categoryService.listLocalized(
      req.validated.query.lang,
      req.validated.query.telegramChatId
    );
    success(res, categories);
  } catch (err) {
    next(err);
  }
}

export async function list(req, res, next) {
  try {
    success(res, await categoryService.list());
  } catch (err) {
    next(err);
  }
}

export async function get(req, res, next) {
  try {
    success(res, await categoryService.get(req.validated.params.id));
  } catch (err) {
    next(err);
  }
}

export async function reorder(req, res, next) {
  try {
    const { parentCategoryId, categoryIds, langCode } = req.validated.body;
    success(res, await categoryService.reorder(parentCategoryId, categoryIds, req.staff.id, langCode));
  } catch (err) {
    next(err);
  }
}

export async function create(req, res, next) {
  try {
    created(res, await categoryService.create(req.validated.body, req.staff.id));
  } catch (err) {
    next(err);
  }
}

export async function update(req, res, next) {
  try {
    success(
      res,
      await categoryService.update(req.validated.params.id, req.validated.body, req.staff.id)
    );
  } catch (err) {
    next(err);
  }
}

export async function remove(req, res, next) {
  try {
    await categoryService.remove(req.validated.params.id, req.staff.id);
    noContent(res);
  } catch (err) {
    next(err);
  }
}

export async function createTranslation(req, res, next) {
  try {
    created(
      res,
      await categoryService.createTranslation(req.validated.params.id, req.validated.body, req.staff)
    );
  } catch (err) {
    next(err);
  }
}

export async function updateTranslation(req, res, next) {
  try {
    success(
      res,
      await categoryService.updateTranslation(
        req.validated.params.id,
        req.validated.params.langCode,
        req.validated.body,
        req.staff
      )
    );
  } catch (err) {
    next(err);
  }
}

export async function removeTranslation(req, res, next) {
  try {
    await categoryService.removeTranslation(
      req.validated.params.id,
      req.validated.params.langCode,
      req.staff.id
    );
    noContent(res);
  } catch (err) {
    next(err);
  }
}
