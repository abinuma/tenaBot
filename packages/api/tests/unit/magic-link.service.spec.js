import { beforeEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import config from '../../src/config/index.js';

const { repo, hash, compare, audit } = vi.hoisted(() => ({
  repo: {
    findStaffByEmail: vi.fn(),
    findStaffById: vi.fn(),
    createMagicLink: vi.fn(),
    findMagicLinkByHash: vi.fn(),
    markMagicLinkUsed: vi.fn(),
    invalidateUnusedMagicLinks: vi.fn(),
    createSession: vi.fn(),
    revokeSession: vi.fn(),
    revokeAllStaffSessions: vi.fn(),
  },
  hash: vi.fn(),
  compare: vi.fn(),
  audit: { log: vi.fn() },
}));

vi.mock('bcrypt', () => ({ default: { hash, compare } }));
vi.mock('../../src/modules/auth/auth.repository.js', () => ({ default: repo }));
vi.mock('../../src/modules/audit/audit.service.js', () => ({ default: audit }));

const { AuthService } = await import('../../src/modules/auth/auth.service.js');
const { AuthenticationError, ValidationError } = await import('../../src/utils/apiError.js');

const translatorStaff = {
  id: 'translator-1',
  email: 'translator@example.com',
  name: 'Abebe Translator',
  isActive: true,
  passwordHash: 'dummy-hash',
  roles: [{ role: 'TRANSLATOR' }],
  translatorLanguages: [{ langCode: 'am' }],
};

const adminStaff = {
  id: 'admin-1',
  email: 'admin@example.com',
  name: 'Super Admin',
  isActive: true,
  passwordHash: 'admin-hash',
  roles: [{ role: 'SUPER_ADMIN' }],
  translatorLanguages: [],
};

describe('AuthService - Magic Links', () => {
  let service;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new AuthService();
    hash.mockImplementation(async value => `hashed:${value}`);
    compare.mockResolvedValue(true);
    repo.createMagicLink.mockResolvedValue({ id: 'ml-1' });
    repo.invalidateUnusedMagicLinks.mockResolvedValue({ count: 1 });
    repo.markMagicLinkUsed.mockResolvedValue({ id: 'ml-1', usedAt: new Date() });
    repo.createSession.mockResolvedValue(undefined);
    audit.log.mockResolvedValue(undefined);
  });

  describe('generateMagicLink', () => {
    it('generates a 24-hour one-time link for active translator', async () => {
      repo.findStaffById.mockResolvedValue(translatorStaff);

      const result = await service.generateMagicLink('translator-1', 'admin-1');

      expect(result).toHaveProperty('token');
      expect(result).toHaveProperty('url');
      expect(result.url).toContain('/magic-login?token=');
      expect(result.expiresAt).toBeInstanceOf(Date);
      expect(repo.invalidateUnusedMagicLinks).toHaveBeenCalledWith('translator-1');
      expect(repo.createMagicLink).toHaveBeenCalledWith(
        expect.objectContaining({
          staffId: 'translator-1',
          tokenHash: expect.any(String),
          expiresAt: expect.any(Date),
        })
      );
      expect(audit.log).toHaveBeenCalledWith('admin-1', 'MAGIC_LINK_GENERATED', 'Staff', 'translator-1', expect.any(Object));
    });

    it('rejects generating link for non-translator accounts', async () => {
      repo.findStaffById.mockResolvedValue(adminStaff);

      await expect(service.generateMagicLink('admin-1', 'admin-1')).rejects.toThrow(
        'Magic login links can only be generated for translator accounts.'
      );
    });

    it('rejects generating link for deactivated accounts', async () => {
      repo.findStaffById.mockResolvedValue({ ...translatorStaff, isActive: false });

      await expect(service.generateMagicLink('translator-1', 'admin-1')).rejects.toThrow(
        'Cannot generate a login link for a deactivated account.'
      );
    });
  });

  describe('verifyAndRedeemMagicLink', () => {
    it('verifies valid magic link, invalidates it immediately, and creates a 20-day session', async () => {
      const now = new Date();
      const future = new Date(now.getTime() + 24 * 60 * 60 * 1000);

      repo.findMagicLinkByHash.mockResolvedValue({
        id: 'ml-1',
        tokenHash: 'some-hash',
        expiresAt: future,
        usedAt: null,
        staff: translatorStaff,
      });

      const result = await service.verifyAndRedeemMagicLink('valid-raw-token');

      expect(repo.markMagicLinkUsed).toHaveBeenCalledWith('ml-1');
      expect(result).toMatchObject({
        tokenType: 'Bearer',
        expiresIn: '20d',
        staff: expect.objectContaining({
          id: 'translator-1',
          email: 'translator@example.com',
          roles: ['TRANSLATOR'],
          translatorLanguages: ['am'],
        }),
      });

      // Verify 20-day access token
      const decoded = jwt.verify(result.accessToken, config.jwt.secret);
      expect(decoded).toMatchObject({
        sub: 'translator-1',
        type: 'access',
        roles: ['TRANSLATOR'],
      });

      // Verify 20-day session creation
      expect(repo.createSession).toHaveBeenCalledWith(
        expect.objectContaining({
          staffId: 'translator-1',
          refreshTokenHash: expect.any(String),
          expiresAt: expect.any(Date),
        })
      );
    });

    it('rejects already used magic link', async () => {
      repo.findMagicLinkByHash.mockResolvedValue({
        id: 'ml-1',
        tokenHash: 'some-hash',
        expiresAt: new Date(Date.now() + 10000),
        usedAt: new Date(),
        staff: translatorStaff,
      });

      await expect(service.verifyAndRedeemMagicLink('already-used-token')).rejects.toThrow(
        'This login link has already been used.'
      );
      expect(repo.markMagicLinkUsed).not.toHaveBeenCalled();
    });

    it('rejects expired magic link', async () => {
      repo.findMagicLinkByHash.mockResolvedValue({
        id: 'ml-1',
        tokenHash: 'some-hash',
        expiresAt: new Date(Date.now() - 1000),
        usedAt: null,
        staff: translatorStaff,
      });

      await expect(service.verifyAndRedeemMagicLink('expired-token')).rejects.toThrow(
        'This login link has expired. Please request a new link.'
      );
      expect(repo.markMagicLinkUsed).not.toHaveBeenCalled();
    });

    it('rejects deactivated translator on redemption', async () => {
      repo.findMagicLinkByHash.mockResolvedValue({
        id: 'ml-1',
        tokenHash: 'some-hash',
        expiresAt: new Date(Date.now() + 10000),
        usedAt: null,
        staff: { ...translatorStaff, isActive: false },
      });

      await expect(service.verifyAndRedeemMagicLink('valid-token')).rejects.toThrow(
        'This translator account has been deactivated.'
      );
    });
  });

  describe('requestMagicLink', () => {
    it('registers request and generates link for registered translator', async () => {
      repo.findStaffByEmail.mockResolvedValue(translatorStaff);
      repo.findStaffById.mockResolvedValue(translatorStaff);

      const res = await service.requestMagicLink('translator@example.com');
      expect(res.message).toContain('login link request has been registered');
      expect(repo.createMagicLink).toHaveBeenCalled();
    });

    it('returns generic message for non-existent email to prevent user enumeration', async () => {
      repo.findStaffByEmail.mockResolvedValue(null);

      const res = await service.requestMagicLink('unknown@example.com');
      expect(res.message).toContain('login link request has been registered');
      expect(repo.createMagicLink).not.toHaveBeenCalled();
    });
  });
});
