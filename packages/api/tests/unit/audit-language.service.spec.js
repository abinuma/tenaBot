import { beforeEach, describe, expect, it, vi } from 'vitest';

const { auditRepo, languageRepo } = vi.hoisted(() => ({
  auditRepo: { create: vi.fn(), findMany: vi.fn() },
  languageRepo: { findAll: vi.fn(), findActive: vi.fn() },
}));
vi.mock('../../src/modules/audit/audit.repository.js', () => ({ default: auditRepo }));
vi.mock('../../src/modules/language/language.repository.js', () => ({ default: languageRepo }));

const { AuditService } = await import('../../src/modules/audit/audit.service.js');
const { LanguageService } = await import('../../src/modules/language/language.service.js');

describe('AuditService', () => {
  beforeEach(() => vi.clearAllMocks());
  it('writes audit records with optional metadata', async () => {
    auditRepo.create.mockResolvedValue({ id: 'audit-1' });
    const service = new AuditService();
    await service.log('staff-1', 'UPDATED', 'Content', 'content-1', { field: 'title' });
    await service.log(null, 'READ', 'Content', 'content-1');
    expect(auditRepo.create).toHaveBeenNthCalledWith(1, {
      actorId: 'staff-1', action: 'UPDATED', resourceType: 'Content', resourceId: 'content-1', metadata: { field: 'title' },
    });
    expect(auditRepo.create.mock.calls[1][0].metadata).toBeUndefined();
  });
  it('paginates audit listings and returns pagination metadata', async () => {
    auditRepo.findMany.mockResolvedValue([[{ id: 'audit-1' }], 21]);
    await expect(new AuditService().list({ page: '2', limit: '10', action: 'UPDATED' })).resolves.toEqual({
      auditLogs: [{ id: 'audit-1' }], pagination: { page: 2, limit: 10, total: 21 },
    });
    expect(auditRepo.findMany).toHaveBeenCalledWith({ page: '2', limit: '10', action: 'UPDATED', skip: 10, take: 10 });
  });
});

describe('LanguageService', () => {
  beforeEach(() => vi.clearAllMocks());
  it('delegates all and active language listings to the repository', async () => {
    languageRepo.findAll.mockResolvedValue([{ code: 'en' }, { code: 'am', isActive: false }]);
    languageRepo.findActive.mockResolvedValue([{ code: 'en' }]);
    const service = new LanguageService();
    await expect(service.listAll()).resolves.toHaveLength(2);
    await expect(service.listActive()).resolves.toEqual([{ code: 'en' }]);
    expect(languageRepo.findAll).toHaveBeenCalledOnce();
    expect(languageRepo.findActive).toHaveBeenCalledOnce();
  });
});
