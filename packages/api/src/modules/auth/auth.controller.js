import { noContent, success } from '../../utils/apiResponse.js';
import authService, { clearAuthCookies, setAuthCookies } from './auth.service.js';

function getCookieRefreshToken(req) {
  const cookieHeader = req.headers?.cookie;
  if (!cookieHeader || typeof cookieHeader !== 'string') return null;
  const match = cookieHeader.match(/refreshToken=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export async function login(req, res, next) {
  try {
    const tokens = await authService.login(req.validated.body);
    setAuthCookies(res, tokens);
    success(res, tokens);
  } catch (err) {
    next(err);
  }
}

export async function refresh(req, res, next) {
  try {
    const body = req.validated.body;
    const token = body.refreshToken || getCookieRefreshToken(req);
    const tokens = await authService.refresh({ refreshToken: token });
    setAuthCookies(res, tokens);
    success(res, tokens);
  } catch (err) {
    next(err);
  }
}

export async function logout(req, res, next) {
  try {
    const body = req.validated.body;
    const token = body?.refreshToken || getCookieRefreshToken(req);
    if (token) {
      await authService.logout({ refreshToken: token });
    }
    clearAuthCookies(res);
    noContent(res);
  } catch (err) {
    clearAuthCookies(res);
    next(err);
  }
}

export async function verifyMagicLink(req, res, next) {
  try {
    const result = await authService.verifyAndRedeemMagicLink(req.validated.body.token);
    setAuthCookies(res, { accessToken: result.accessToken, refreshToken: result.refreshToken });
    success(res, result);
  } catch (err) {
    next(err);
  }
}

export async function requestMagicLink(req, res, next) {
  try {
    const result = await authService.requestMagicLink(req.validated.body.email);
    success(res, result);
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
