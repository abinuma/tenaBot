import { beforeEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import config from '../../src/config/index.js';

const { repo, hash, compare } = vi.hoisted(() => ({
  repo: { findStaffByEmail: vi.fn(), findStaffById: vi.fn(), findSessionById: vi.fn(), createSession: vi.fn(), revokeSession: vi.fn() },
  hash: vi.fn(), compare: vi.fn(),
}));
vi.mock('bcrypt', () => ({ default: { hash, compare } }));
vi.mock('../../src/modules/auth/auth.repository.js', () => ({ default: repo }));
const { AuthService } = await import('../../src/modules/auth/auth.service.js');
const { AuthenticationError } = await import('../../src/utils/apiError.js');
const { PASSWORD_SETUP_REQUIRED } = await import('../../src/modules/auth/auth.constants.js');

const staff = { id: 'staff-1', email: 'staff@example.test', isActive: true, passwordHash: 'password-hash', roles: [{ role: 'SUPER_ADMIN' }] };
const refreshToken = (id = 'session-old') => jwt.sign(
  { sub: staff.id, type: 'refresh' }, config.jwt.secret, { algorithm: 'HS256', expiresIn: '1h', jwtid: id }
);

describe('AuthService', () => {
  let service;
  beforeEach(() => {
    vi.clearAllMocks(); service = new AuthService();
    hash.mockImplementation(async value => `hashed:${value}`); compare.mockResolvedValue(false);
    repo.createSession.mockResolvedValue(undefined); repo.revokeSession.mockResolvedValue({ count: 1 });
  });
  it('rejects missing, inactive, and incorrect-password logins', async () => {
    repo.findStaffByEmail.mockResolvedValue(null);
    await expect(service.login({ email: 'none', password: 'bad' })).rejects.toBeInstanceOf(AuthenticationError);
    repo.findStaffByEmail.mockResolvedValue({ ...staff, isActive: false });
    await expect(service.login({ email: staff.email, password: 'bad' })).rejects.toBeInstanceOf(AuthenticationError);
    repo.findStaffByEmail.mockResolvedValue(staff);
    await expect(service.login({ email: staff.email, password: 'bad' })).rejects.toBeInstanceOf(AuthenticationError);
  });
  it('rejects password login until initial account setup is complete', async () => {
    repo.findStaffByEmail.mockResolvedValue({ ...staff, passwordHash: PASSWORD_SETUP_REQUIRED });
    await expect(service.login({ email: staff.email, password: 'anything' })).rejects.toBeInstanceOf(AuthenticationError);
    expect(compare).not.toHaveBeenCalled();
  });
  it('issues access and refresh tokens and persists a hashed refresh session', async () => {
    repo.findStaffByEmail.mockResolvedValue(staff); compare.mockResolvedValue(true);
    const tokens = await service.login({ email: staff.email, password: 'secret' });
    expect(tokens).toMatchObject({ tokenType: 'Bearer', expiresIn: config.jwt.expiry });
    expect(jwt.verify(tokens.accessToken, config.jwt.secret)).toMatchObject({ sub: staff.id, type: 'access', roles: ['SUPER_ADMIN'] });
    expect(jwt.verify(tokens.refreshToken, config.jwt.secret)).toMatchObject({ sub: staff.id, type: 'refresh' });
    expect(repo.createSession).toHaveBeenCalledWith(expect.objectContaining({
      staffId: staff.id, refreshTokenHash: `hashed:${tokens.refreshToken}`, expiresAt: expect.any(Date),
    }));
  });
  it('rejects invalid refresh tokens and missing or revoked sessions', async () => {
    await expect(service.refresh({ refreshToken: 'invalid' })).rejects.toBeInstanceOf(AuthenticationError);
    const token = refreshToken(); repo.findSessionById.mockResolvedValue(null);
    await expect(service.refresh({ refreshToken: token })).rejects.toBeInstanceOf(AuthenticationError);
    repo.findSessionById.mockResolvedValue({ id: 'session-old', staffId: staff.id, revokedAt: new Date(), expiresAt: new Date(Date.now() + 60_000) });
    await expect(service.refresh({ refreshToken: token })).rejects.toBeInstanceOf(AuthenticationError);
  });
  it('rotates a valid refresh session and persists a replacement', async () => {
    const token = refreshToken();
    repo.findSessionById.mockResolvedValue({ id: 'session-old', staffId: staff.id, revokedAt: null, expiresAt: new Date(Date.now() + 60_000), refreshTokenHash: 'stored-hash' });
    compare.mockResolvedValue(true); repo.findStaffById.mockResolvedValue(staff);
    const tokens = await service.refresh({ refreshToken: token });
    expect(jwt.verify(tokens.accessToken, config.jwt.secret)).toMatchObject({ sub: staff.id, type: 'access' });
    expect(repo.revokeSession).toHaveBeenCalledWith('session-old');
    expect(repo.createSession).toHaveBeenCalledOnce();
  });
  it('rejects refresh when the account is inactive or session revocation loses a race', async () => {
    const token = refreshToken();
    repo.findSessionById.mockResolvedValue({ id: 'session-old', staffId: staff.id, revokedAt: null, expiresAt: new Date(Date.now() + 60_000), refreshTokenHash: 'stored-hash' });
    compare.mockResolvedValue(true); repo.findStaffById.mockResolvedValue({ ...staff, isActive: false });
    await expect(service.refresh({ refreshToken: token })).rejects.toBeInstanceOf(AuthenticationError);
    repo.findStaffById.mockResolvedValue(staff); repo.revokeSession.mockResolvedValue({ count: 0 });
    await expect(service.refresh({ refreshToken: token })).rejects.toBeInstanceOf(AuthenticationError);
  });
  it('revokes a matching refresh session on logout', async () => {
    const token = refreshToken();
    repo.findSessionById.mockResolvedValue({ id: 'session-old', staffId: staff.id, refreshTokenHash: 'stored-hash' });
    compare.mockResolvedValue(true);
    await expect(service.logout({ refreshToken: token })).resolves.toBeUndefined();
    expect(repo.revokeSession).toHaveBeenCalledWith('session-old');
  });
  it('rejects logout for unknown sessions and mismatched token hashes', async () => {
    const token = refreshToken(); repo.findSessionById.mockResolvedValue(null);
    await expect(service.logout({ refreshToken: token })).rejects.toBeInstanceOf(AuthenticationError);
    repo.findSessionById.mockResolvedValue({ id: 'session-old', staffId: staff.id, refreshTokenHash: 'stored-hash' });
    compare.mockResolvedValue(false);
    await expect(service.logout({ refreshToken: token })).rejects.toBeInstanceOf(AuthenticationError);
  });
});
