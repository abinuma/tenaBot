import { beforeEach, describe, expect, it, vi } from 'vitest';
const { repo } = vi.hoisted(() => ({ repo: { isLanguageActive: vi.fn(), upsertByTelegramChatId: vi.fn(), findByTelegramChatId: vi.fn(), upsertProfile: vi.fn() } }));
vi.mock('../../src/modules/user/user.repository.js', () => ({ default: repo }));
const { UserService } = await import('../../src/modules/user/user.service.js');
const { NotFoundError, ValidationError } = await import('../../src/utils/apiError.js');

describe('UserService', () => {
  let service;
  beforeEach(() => { vi.clearAllMocks(); service = new UserService(); repo.isLanguageActive.mockResolvedValue({ code: 'en' }); });
  it('registers with an active language', async () => {
    repo.upsertByTelegramChatId.mockResolvedValue({ id: 'user-1' });
    await expect(service.register({ telegramChatId: '123', langCode: 'en' })).resolves.toEqual({ id: 'user-1' });
    expect(repo.upsertByTelegramChatId).toHaveBeenCalledWith({ telegramChatId: '123', langCode: 'en' });
  });
  it('rejects registration when the language is not active', async () => {
    repo.isLanguageActive.mockResolvedValue(null);
    await expect(service.register({ langCode: 'xx' })).rejects.toBeInstanceOf(ValidationError);
    expect(repo.upsertByTelegramChatId).not.toHaveBeenCalled();
  });
  it('returns user profiles and reports unknown users', async () => {
    repo.findByTelegramChatId.mockResolvedValue({ id: 'user-1' });
    await expect(service.getProfile('123')).resolves.toEqual({ id: 'user-1' });
    repo.findByTelegramChatId.mockResolvedValue(null);
    await expect(service.getProfile('missing')).rejects.toBeInstanceOf(NotFoundError);
  });
  it('requires an existing user before updating their profile', async () => {
    repo.findByTelegramChatId.mockResolvedValue({ id: 'user-1' });
    repo.upsertProfile.mockResolvedValue({ gender: 'female' });
    await expect(service.updateProfile('123', { gender: 'female' })).resolves.toEqual({ gender: 'female' });
    expect(repo.upsertProfile).toHaveBeenCalledWith('123', { gender: 'female' });
    repo.findByTelegramChatId.mockResolvedValue(null);
    await expect(service.updateProfile('missing', {})).rejects.toBeInstanceOf(NotFoundError);
  });
});
