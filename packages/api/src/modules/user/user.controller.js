import { created, success } from '../../utils/apiResponse.js';
import { NotFoundError } from '../../utils/apiError.js';
import userService from './user.service.js';

export async function register(req, res, next) {
  try {
    const user = await userService.register(req.validated.body);
    created(res, user);
  } catch (err) {
    next(err);
  }
}

export async function getProfile(req, res, next) {
  try {
    const user = await userService.getProfile(req.validated.params.telegramChatId);
    success(res, user);
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const user = await userService.updateProfile(
      req.validated.params.telegramChatId,
      req.validated.body
    );
    success(res, user);
  } catch (err) {
    next(err);
  }
}

export async function resetProfile(req, res, next) {
  try {
    if (!req.app.locals.config?.isDevelopment) {
      return next(new NotFoundError('Route not found.'));
    }
    const user = await userService.resetProfile(req.validated.params.telegramChatId);
    success(res, user);
  } catch (err) {
    next(err);
  }
}
