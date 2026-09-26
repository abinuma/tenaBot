import { beforeEach, describe, expect, it, vi } from 'vitest';

const { repo, audit } = vi.hoisted(() => ({
  repo: { findByContentAndLang: vi.fn(), update: vi.fn() },
  audit: { log: vi.fn() },
}));

vi.mock('../../src/modules/translation/translation.repository.js', () => ({ default: repo }));
vi.mock('../../src/modules/audit/audit.service.js', () => ({ default: audit }));

const { TranslationService } = await import('../../src/modules/translation/translation.service.js');
const { AuthorizationError, NotFoundError, ValidationError } = await import('../../src/utils/apiError.js');

describe('TranslationService.updateStatus', () => {
  let service;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new TranslationService();
    repo.findByContentAndLang.mockResolvedValue({ id: 'translation-1', contentId: 'content-1', langCode: 'en', status: 'DRAFT' });
    repo.update.mockImplementation(async (_id, changes) => ({ id: 'translation-1', ...changes }));
    audit.log.mockResolvedValue(undefined);
  });

  it('allows translators to submit a draft for review', async () => {
    await service.updateStatus('content-1', 'en', 'UNDER_REVIEW', { id: 'translator-1', roles: ['TRANSLATOR'] });
    expect(repo.update).toHaveBeenCalledWith('translation-1', { status: 'UNDER_REVIEW' });
    expect(audit.log).toHaveBeenCalledWith('translator-1', 'TRANSLATION_STATUS_CHANGED', 'ContentTranslation', 'translation-1', {
      contentId: 'content-1', langCode: 'en', from: 'DRAFT', requestedStatus: 'UNDER_REVIEW', to: 'UNDER_REVIEW',
    });
  });

  it('maps reviewer rejection back to draft', async () => {
    repo.findByContentAndLang.mockResolvedValue({ id: 'translation-1', status: 'UNDER_REVIEW' });
    await service.updateStatus('content-1', 'en', 'REJECTED', { id: 'reviewer-1', roles: ['HEALTH_REVIEWER'] });
    expect(repo.update).toHaveBeenCalledWith('translation-1', { status: 'DRAFT' });
  });

  it('allows managers to publish approved translations', async () => {
    repo.findByContentAndLang.mockResolvedValue({ id: 'translation-1', status: 'APPROVED' });
    await service.updateStatus('content-1', 'en', 'PUBLISHED', { id: 'manager-1', roles: ['CONTENT_MANAGER'] });
    expect(repo.update).toHaveBeenCalledWith('translation-1', { status: 'PUBLISHED' });
  });

  it.each([
    ['DRAFT', 'APPROVED', ['SUPER_ADMIN']],
    ['PUBLISHED', 'DRAFT', ['SUPER_ADMIN']],
  ])('rejects transition %s -> %s', async (status, requested, roles) => {
    repo.findByContentAndLang.mockResolvedValue({ id: 'translation-1', status });
    await expect(service.updateStatus('content-1', 'en', requested, { id: 'staff-1', roles })).rejects.toBeInstanceOf(ValidationError);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('rejects a valid transition for the wrong role', async () => {
    await expect(service.updateStatus('content-1', 'en', 'UNDER_REVIEW', { id: 'manager-1', roles: ['CONTENT_MANAGER'] })).rejects.toBeInstanceOf(AuthorizationError);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('reports a missing translation', async () => {
    repo.findByContentAndLang.mockResolvedValue(null);
    await expect(service.updateStatus('content-1', 'en', 'UNDER_REVIEW', { id: 'translator-1', roles: ['TRANSLATOR'] })).rejects.toBeInstanceOf(NotFoundError);
  });
});
