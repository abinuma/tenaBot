import { beforeEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
const { repo, hash, compare, audit, mailer, google, authConfig } = vi.hoisted(() => ({
  repo: {
    findStaffByEmail: vi.fn(), findSetupLinkByHash: vi.fn(), createSetupLink: vi.fn(),
    invalidateUnusedSetupLinks: vi.fn(), completeAccountSetup: vi.fn(), createSession: vi.fn(),
  },
  hash: vi.fn(), compare: vi.fn(), audit: { log: vi.fn() }, mailer: { sendAccountSetupEmail: vi.fn() },
  google: { generateAuthUrl: vi.fn(), getToken: vi.fn(), verifyIdToken: vi.fn() },
  authConfig: {
    nodeEnv: 'test', corsOrigin: 'http://localhost:5173', dashboardUrl: 'http://localhost:5173',
    jwt: { secret: 'test-secret-that-is-at-least-thirty-two-characters', expiry: '15m', refreshExpiry: '7d' },
    google: { clientId: 'google-client-id', clientSecret: 'google-client-secret', redirectUri: 'http://localhost:3000/api/v1/auth/google/callback' },
  },
}));

vi.mock('bcrypt', () => ({ default: { hash, compare } }));
vi.mock('google-auth-library', () => ({ OAuth2Client: vi.fn(function OAuth2Client() { return google; }) }));
vi.mock('../../src/config/index.js', () => ({ default: authConfig }));
vi.mock('../../src/modules/auth/auth.repository.js', () => ({ default: repo }));
vi.mock('../../src/modules/auth/auth.mailer.js', () => mailer);
vi.mock('../../src/modules/audit/audit.service.js', () => ({ default: audit }));

const { AuthService } = await import('../../src/modules/auth/auth.service.js');
const { AuthenticationError } = await import('../../src/utils/apiError.js');
const { PASSWORD_SETUP_REQUIRED } = await import('../../src/modules/auth/auth.constants.js');

const staff = {
  id: 'staff-1', email: 'staff@example.test', name: 'Staff Member', isActive: true,
  passwordHash: PASSWORD_SETUP_REQUIRED, roles: [{ role: 'ANALYST' }], translatorLanguages: [],
};

describe('Staff account setup and Google authentication', () => {
  let service;
  beforeEach(() => {
    vi.clearAllMocks();
    service = new AuthService();
    hash.mockImplementation(async value => `hashed:${value}`);
    compare.mockResolvedValue(false);
    audit.log.mockResolvedValue(undefined);
    repo.createSession.mockResolvedValue(undefined);
    repo.invalidateUnusedSetupLinks.mockResolvedValue({ count: 1 });
    mailer.sendAccountSetupEmail.mockResolvedValue(undefined);
  });

  it('identifies an active account pending setup without sending email before requested', async () => {
    repo.findStaffByEmail.mockResolvedValue(staff);
    const result = await service.beginLogin(staff.email);
    expect(result).toEqual({ accountFound: true, setupRequired: true });
    expect(mailer.sendAccountSetupEmail).not.toHaveBeenCalled();
    expect(repo.createSetupLink).not.toHaveBeenCalled();
  });

  it('emails an expiring one-time setup link only when requested for an account pending setup', async () => {
    repo.findStaffByEmail.mockResolvedValue(staff);
    const result = await service.beginLogin(staff.email, { sendSetupLink: true });
    expect(result).toEqual({ accountFound: true, setupRequired: true });
    expect(repo.createSetupLink).toHaveBeenCalledWith(expect.objectContaining({
      staffId: staff.id, tokenHash: expect.any(String), expiresAt: expect.any(Date),
    }));
    const url = mailer.sendAccountSetupEmail.mock.calls[0][1];
    expect(url).toContain('/account-setup?token=setup_');
    expect(repo.invalidateUnusedSetupLinks).toHaveBeenCalledWith(staff.id);
  });

  it('does not send or create setup links for unknown or already set up accounts', async () => {
    repo.findStaffByEmail.mockResolvedValue(null);
    const unknown = await service.beginLogin('unknown@example.test');
    repo.findStaffByEmail.mockResolvedValue({ ...staff, passwordHash: 'bcrypt-hash' });
    const existing = await service.beginLogin(staff.email);
    expect(unknown).toEqual({ accountFound: false, setupRequired: false });
    expect(existing).toEqual({ accountFound: true, setupRequired: false });
    expect(mailer.sendAccountSetupEmail).not.toHaveBeenCalled();
    expect(repo.createSetupLink).not.toHaveBeenCalled();
    expect(repo.invalidateUnusedSetupLinks).not.toHaveBeenCalled();
  });

  it('consumes a valid setup link, hashes the new password, and creates a session', async () => {
    const token = 'setup_012345678901234567890123456789';
    repo.findSetupLinkByHash.mockResolvedValue({
      id: 'setup-id', staffId: staff.id, usedAt: null, expiresAt: new Date(Date.now() + 60_000), staff,
    });
    repo.completeAccountSetup.mockResolvedValue(true);
    const tokens = await service.completeAccountSetup({ token, password: 'new-secure-password' });
    expect(repo.completeAccountSetup).toHaveBeenCalledWith({
      linkId: 'setup-id', staffId: staff.id, passwordHash: 'hashed:new-secure-password',
    });
    expect(tokens).toMatchObject({ tokenType: 'Bearer', expiresIn: authConfig.jwt.expiry });
    expect(jwt.verify(tokens.accessToken, authConfig.jwt.secret)).toMatchObject({ sub: staff.id, roles: ['ANALYST'] });
    expect(repo.createSession).toHaveBeenCalledOnce();
  });

  it('rejects an old direct-login token before looking up the token record', async () => {
    await expect(service.completeAccountSetup({ token: 'old-magic-link-token', password: 'password123' }))
      .rejects.toBeInstanceOf(AuthenticationError);
    expect(repo.findSetupLinkByHash).not.toHaveBeenCalled();
  });

  it('rejects a used, expired, inactive, or no-longer-pending setup record', async () => {
    const token = 'setup_012345678901234567890123456789';
    for (const record of [
      { usedAt: new Date(), expiresAt: new Date(Date.now() + 60_000), staff },
      { usedAt: null, expiresAt: new Date(Date.now() - 1), staff },
      { usedAt: null, expiresAt: new Date(Date.now() + 60_000), staff: { ...staff, isActive: false } },
      { usedAt: null, expiresAt: new Date(Date.now() + 60_000), staff: { ...staff, passwordHash: 'bcrypt-hash' } },
    ]) {
      repo.findSetupLinkByHash.mockResolvedValue({ id: 'setup-id', staffId: staff.id, ...record });
      await expect(service.completeAccountSetup({ token, password: 'new-secure-password' }))
        .rejects.toBeInstanceOf(AuthenticationError);
    }
    expect(repo.completeAccountSetup).not.toHaveBeenCalled();
  });

  it('requires matching OAuth state and a verified Google email matching an active staff record', async () => {
    google.getToken.mockResolvedValue({ tokens: { id_token: 'signed-id-token' } });
    google.verifyIdToken.mockResolvedValue({ getPayload: () => ({ email: staff.email, email_verified: true }) });
    repo.findStaffByEmail.mockResolvedValue({ ...staff, passwordHash: 'bcrypt-hash' });
    await expect(service.completeGoogleLogin({ code: 'oauth-code', state: 'state-a', expectedState: 'state-b' }))
      .rejects.toBeInstanceOf(AuthenticationError);
    const result = await service.completeGoogleLogin({ code: 'oauth-code', state: 'same-state', expectedState: 'same-state' });
    expect(repo.findStaffByEmail).toHaveBeenCalledWith(staff.email);
    expect(jwt.verify(result.accessToken, authConfig.jwt.secret)).toMatchObject({ sub: staff.id, roles: ['ANALYST'] });
  });
});
