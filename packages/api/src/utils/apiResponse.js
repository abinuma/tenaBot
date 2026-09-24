import { ApiError } from './apiError.js';

export function success(res, data, statusCode = 200, meta = null) {
  const body = { success: true, data };
  if (meta !== null && meta !== undefined) body.meta = meta;
  return res.status(statusCode).json(body);
}

export function error(res, error) {
  const isApiError = error instanceof ApiError;
  const statusCode = isApiError && error.statusCode ? error.statusCode : 500;
  const body = {
    success: false,
    error: {
      code: isApiError ? error.code : 'INTERNAL_ERROR',
      message: isApiError ? error.message : 'Internal server error',
      details: isApiError ? error.details : [],
    },
  };
  return res.status(statusCode).json(body);
}

export function created(res, data) {
  return success(res, data, 201);
}

export function noContent(res) {
  return res.status(204).end();
}

export function paginated(res, data, pagination) {
  const { page, limit, total } = pagination;
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  return success(res, data, 200, { page, limit, total, totalPages });
}