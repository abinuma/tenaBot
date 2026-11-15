import { Router } from 'express';
import { loginRateLimiter } from '../../middleware/rateLimiter.js';
import validate from '../../middleware/validate.js';
import { login, logout, me, refresh, requestMagicLink, verifyMagicLink } from './auth.controller.js';
import { authenticate } from '../../middleware/authenticate.js';
import { loginSchema, logoutSchema, refreshSchema, requestMagicLinkSchema, verifyMagicLinkSchema } from './auth.validation.js';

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

/**
 * @openapi
 * /api/v1/auth/magic-login/verify:
 *   post:
 *     tags: [Authentication]
 *     summary: Verify and redeem a translator magic login link
 *     description: >
 *       Verifies the one-time magic login token, invalidates it immediately,
 *       and establishes a persistent 20-day session with HTTP-only secure cookies.
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token]
 *             properties:
 *               token:
 *                 type: string
 *     responses:
 *       200:
 *         description: Translator authenticated and 20-day session created.
 *       401:
 *         $ref: '#/components/responses/AuthenticationError'
 */
authRouter.post('/magic-login/verify', loginRateLimiter, validate(verifyMagicLinkSchema), verifyMagicLink);

/**
 * @openapi
 * /api/v1/auth/magic-link/request:
 *   post:
 *     tags: [Authentication]
 *     summary: Request a new magic login link for an active translator
 *     description: >
 *       Allows an active translator whose session has expired to register a request for a new link.
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *     responses:
 *       200:
 *         description: Request received.
 */
authRouter.post('/magic-link/request', loginRateLimiter, validate(requestMagicLinkSchema), requestMagicLink);

export default authRouter;
