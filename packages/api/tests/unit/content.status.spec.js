import { beforeEach, describe, expect, it, vi } from 'vitest';

const { repo, audit } = vi.hoisted(() => ({
  repo: { findById: vi.fn(), updateStatus: vi.fn() },
  audit: { log: vi.fn() },
}));

vi.mock('../../src/modules/content/content.repository.js', () => ({ default: repo }));
vi.mock('../../src/modules/audit/audit.service.js', () => ({ default: audit }));

const { ContentService } = await import('../../src/modules/content/content.service.js');
const { ValidationError } = await import('../../src/utils/apiError.js');
const { CONTENT_STATUSES } = await import('../../src/utils/constants.js');

describe('two-state content publication', () => {
  let service;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ContentService();
    repo.findById.mockResolvedValue({ id: 'content-1', status: 'DRAFT' });
    repo.updateStatus.mockImplementation(async (id, data) => ({ id, ...data }));
    audit.log.mockResolvedValue(undefined);
  });

  it('allows Draft content to be published', async () => {
    await service.updateStatus('content-1', 'PUBLISHED', {
      id: 'admin-1',
      roles: ['SUPER_ADMIN'],
    });

    expect(repo.updateStatus).toHaveBeenCalledWith('content-1', {
      status: 'PUBLISHED',
      publishedAt: expect.any(Date),
    });
  });

  it('returns Published content to Draft', async () => {
    repo.findById.mockResolvedValue({ id: 'content-1', status: 'PUBLISHED' });

    await service.updateStatus('content-1', 'DRAFT', {
      id: 'admin-1',
      roles: ['SUPER_ADMIN'],
    });

    expect(repo.updateStatus).toHaveBeenCalledWith('content-1', { status: 'DRAFT' });
  });

  it('rejects the retired Unpublished content status', async () => {
    repo.findById.mockResolvedValue({ id: 'content-1', status: 'PUBLISHED' });

    await expect(
      service.updateStatus('content-1', 'UNPUBLISHED', {
        id: 'admin-1',
        roles: ['SUPER_ADMIN'],
      })
    ).rejects.toBeInstanceOf(ValidationError);

    expect(repo.updateStatus).not.toHaveBeenCalled();
  });

  it('accepts only Draft and Published content statuses', () => {
    expect(CONTENT_STATUSES).toEqual(['DRAFT', 'PUBLISHED']);
  });
});
