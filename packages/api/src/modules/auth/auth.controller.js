import { noContent, success } from '../../utils/apiResponse.js';
import authService from './auth.service.js';

export async function login(req, res, next) {
  try {
    const tokens = await authService.login(req.validated.body);
    success(res, tokens);
  } catch (err) {
    next(err);
  }
}

export async function refresh(req, res, next) {
  try {
    const tokens = await authService.refresh(req.validated.body);
    success(res, tokens);
  } catch (err) {
    next(err);
  }
}

export async function logout(req, res, next) {
  try {
    await authService.logout(req.validated.body);
    noContent(res);
  } catch (err) {
    next(err);
  }
}

export function me(req, res) {
  success(res, {
    id: req.staff.id,
    email: req.staff.email,
    name: req.staff.name,
    roles: req.staff.roles,
    translatorLanguages: req.staff.translatorLanguages,
  });
}
