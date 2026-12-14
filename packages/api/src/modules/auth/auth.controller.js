import { noContent, success } from '../../utils/apiResponse.js';
import config from '../../config/index.js';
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

export async function beginLogin(req, res, next) {
  try {
    success(res, await authService.beginLogin(req.validated.body.email, {
      sendSetupLink: req.validated.body.sendSetupLink,
    }));
  } catch (err) {
    next(err);
  }
}

export async function completeAccountSetup(req, res, next) {
  try {
    const tokens = await authService.completeAccountSetup(req.validated.body);
    setAuthCookies(res, tokens);
    success(res, tokens);
  } catch (err) {
    next(err);
  }
}

function oauthCookieOptions(maxAge) {
  const isProd = config.nodeEnv === 'production';
  return { httpOnly: true, secure: isProd, sameSite: isProd ? 'none' : 'lax', path: '/api/v1/auth/google', maxAge };
}

export async function googleStart(req, res, next) {
  try {
    const { state, url } = await authService.createGoogleAuthorization();
    res.cookie('googleOAuthState', state, oauthCookieOptions(5 * 60 * 1000));
    res.redirect(url);
  } catch (err) {
    next(err);
  }
}

function getCookie(req, name) {
  const cookieHeader = req.headers?.cookie;
  if (!cookieHeader) return null;
  const item = cookieHeader.split(';').map(value => value.trim()).find(value => value.startsWith(`${name}=`));
  return item ? decodeURIComponent(item.slice(name.length + 1)) : null;
}

export async function googleCallback(req, res) {
  const stateCookie = getCookie(req, 'googleOAuthState');
  res.clearCookie('googleOAuthState', oauthCookieOptions(0));
  try {
    if (req.query.error || typeof req.query.code !== 'string' || typeof req.query.state !== 'string') {
      throw new Error('Google sign-in was canceled or incomplete.');
    }
    const tokens = await authService.completeGoogleLogin({
      code: req.query.code,
      state: req.query.state,
      expectedState: stateCookie,
    });
    setAuthCookies(res, tokens);
    res.redirect(`${config.dashboardUrl}/google-callback`);
  } catch {
    clearAuthCookies(res);
    res.redirect(`${config.dashboardUrl}/login?googleError=1`);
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
