import { Router } from 'express';
import { loginRateLimiter } from '../../middleware/rateLimiter.js';
import validate from '../../middleware/validate.js';
import { beginLogin, completeAccountSetup, googleCallback, googleStart, login, logout, me, refresh } from './auth.controller.js';
import { authenticate } from '../../middleware/authenticate.js';
import { beginLoginSchema, completeAccountSetupSchema, loginSchema, logoutSchema, refreshSchema } from './auth.validation.js';

const authRouter = Router();

/**
 * @openapi
 * /api/v1/auth/me:
 *   get:
 *     tags: [Authentication]
 *     summary: Get the authenticated staff profile
 *     description: Returns the active staff member and assigned roles for the supplied access token.
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: The authenticated staff profile.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/StaffEnvelope'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 */
authRouter.get('/me', authenticate, me);

/**
 * @openapi
 * /api/v1/auth/login:
 *   post:
 *     tags: [Authentication]
 *     summary: Log in a staff member
 *     description: >
 *       Verifies the credentials with bcrypt and issues an access token
 *       (`JWT_EXPIRY`, 15m by default) plus a single-use refresh token
 *       (`JWT_REFRESH_EXPIRY`, 7d by default) whose hash is stored in a staff
 *       session. Rate limited to 10 requests per 15 minutes per IP.
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LoginRequest'
 *     responses:
 *       200:
 *         description: Token pair issued for the active staff account.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthTokensEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       429:
 *         $ref: '#/components/responses/RateLimited'
 */
authRouter.post('/login', loginRateLimiter, validate(loginSchema), login);

/**
 * @openapi
 * /api/v1/auth/login/start:
 *   post:
 *     tags: [Authentication]
 *     summary: Start staff sign-in or initial account setup
 *     description: Checks whether the entered staff account needs initial password setup. Sends a setup link only when requested for an active account still pending setup.
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LoginStartRequest'
 *     responses:
 *       200:
 *         description: Sign-in flow started.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/LoginStartResponse'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 */
authRouter.post('/login/start', loginRateLimiter, validate(beginLoginSchema), beginLogin);

/**
 * @openapi
 * /api/v1/auth/account-setup/complete:
 *   post:
 *     tags: [Authentication]
 *     summary: Create a staff password from a setup link
 *     description: Consumes a valid, unused account setup link, stores a password hash, and issues a normal staff session.
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/AccountSetupRequest'
 *     responses:
 *       200:
 *         description: Password created and staff session issued.
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 */
authRouter.post('/account-setup/complete', loginRateLimiter, validate(completeAccountSetupSchema), completeAccountSetup);

/**
 * @openapi
 * /api/v1/auth/google:
 *   get:
 *     tags: [Authentication]
 *     summary: Begin Google staff sign-in
 *     description: Redirects to Google OAuth with a random state value for CSRF protection.
 *     security: []
 *     responses:
 *       302:
 *         description: Redirect to Google consent.
 */
authRouter.get('/google', loginRateLimiter, googleStart);

/**
 * @openapi
 * /api/v1/auth/google/callback:
 *   get:
 *     tags: [Authentication]
 *     summary: Complete Google staff sign-in
 *     description: Verifies the OAuth state and Google email, then redirects to the dashboard for an active staff account.
 *     security: []
 *     responses:
 *       302:
 *         description: Redirect to the dashboard sign-in completion page.
 */
authRouter.get('/google/callback', loginRateLimiter, googleCallback);
/**
 * @openapi
 * /api/v1/auth/refresh:
 *   post:
 *     tags: [Authentication]
 *     summary: Rotate the refresh token
 *     description: >
 *       Validates the refresh token and its stored hash, revokes the session and
 *       returns a new token pair. Each refresh token can be used only once.
 *       Rate limited to 10 requests per 15 minutes per IP.
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RefreshRequest'
 *     responses:
 *       200:
 *         description: A new token pair; the previous refresh token is revoked.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthTokensEnvelope'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       429:
 *         $ref: '#/components/responses/RateLimited'
 */
authRouter.post('/refresh', loginRateLimiter, validate(refreshSchema), refresh);
/**
 * @openapi
 * /api/v1/auth/logout:
 *   post:
 *     tags: [Authentication]
 *     summary: Revoke a refresh token
 *     description: >
 *       Revokes the staff session behind the refresh token. Access tokens are not
 *       revoked and expire on their own. Rate limited to 10 requests per 15
 *       minutes per IP.
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RefreshRequest'
 *     responses:
 *       204:
 *         description: The session was revoked.
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 *       429:
 *         $ref: '#/components/responses/RateLimited'
 */
authRouter.post('/logout', loginRateLimiter, validate(logoutSchema), logout);

export default authRouter;
