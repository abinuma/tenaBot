import { created, noContent, paginated, success } from '../../utils/apiResponse.js';
import systemTextService from './system-text.service.js';

export async function getForBot(req, res, next) {
  try {
    const catalog = await systemTextService.getForBot(req.validated?.query?.lang);
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    success(res, catalog);
  } catch (err) {
    next(err);
  }
}

export async function listAdmin(req, res, next) {
  try {
    const { translations, pagination } = await systemTextService.listAdmin(
      req.validated?.query || req.query,
      req.staff
    );
    paginated(res, translations, pagination);
  } catch (err) {
    next(err);
  }
}

export async function getKeysAndStats(req, res, next) {
  try {
    const data = await systemTextService.getKeysAndStats(req.staff);
    success(res, data);
  } catch (err) {
    next(err);
  }
}

export async function save(req, res, next) {
  try {
    const record = await systemTextService.save(req.validated.body, req.staff);
    success(res, record);
  } catch (err) {
    next(err);
  }
}

export async function saveBatch(req, res, next) {
  try {
    const { langCode, translations } = req.validated.body;
    const records = await systemTextService.saveBatch(langCode, translations, req.staff);
    created(res, records);
  } catch (err) {
    next(err);
  }
}

export async function updateStatus(req, res, next) {
  try {
    const record = await systemTextService.updateStatus(
      req.validated.params.id,
      req.validated.body.status,
      req.staff
    );
    success(res, record);
  } catch (err) {
    next(err);
  }
}

export async function remove(req, res, next) {
  try {
    await systemTextService.remove(req.validated.params.id, req.staff);
    noContent(res);
  } catch (err) {
    next(err);
  }
}
