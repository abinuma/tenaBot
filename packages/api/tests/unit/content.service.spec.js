import { beforeEach, describe, expect, it, vi } from 'vitest';

const { repo, audit } = vi.hoisted(() => ({
  repo: { findById: vi.fn(), update: vi.fn() },
  audit: { log: vi.fn() },
}));

vi.mock('../../src/modules/content/content.repository.js', () => ({ default: repo }));
vi.mock('../../src/modules/audit/audit.service.js', () => ({ default: audit }));

const { ContentService } = await import('../../src/modules/content/content.service.js');
const { AuthorizationError, NotFoundError, ValidationError } = await import('../../src/utils/apiError.js');

describe('ContentService.updateStatus', () => {
  let service;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ContentService();
    repo.findById.mockResolvedValue({ id: 'content-1', status: 'DRAFT' });
    repo.update.mockImplementation(async (_id, changes) => ({ id: 'content-1', ...changes }));
    audit.log.mockResolvedValue(undefined);
  });

  it('allows content managers to submit a draft for review', async () => {
    await service.updateStatus('content-1', 'UNDER_REVIEW', { id: 'staff-1', roles: ['CONTENT_MANAGER'] });
    expect(repo.update).toHaveBeenCalledWith('content-1', { status: 'UNDER_REVIEW' });
    expect(audit.log).toHaveBeenCalledWith('staff-1', 'CONTENT_STATUS_CHANGED', 'Content', 'content-1', {
      from: 'DRAFT', requestedStatus: 'UNDER_REVIEW', to: 'UNDER_REVIEW',
    });
  });

  it('records reviewer and review time when approved', async () => {
    repo.findById.mockResolvedValue({ id: 'content-1', status: 'UNDER_REVIEW' });
    const before = Date.now();
    await service.updateStatus('content-1', 'APPROVED', { id: 'reviewer-1', roles: ['HEALTH_REVIEWER'] });
    const [id, update] = repo.update.mock.calls[0];
    expect(id).toBe('content-1');
    expect(update).toMatchObject({ status: 'APPROVED', reviewerId: 'reviewer-1' });
    expect(update.reviewedAt).toBeInstanceOf(Date);
    expect(update.reviewedAt.getTime()).toBeGreaterThanOrEqual(before);
  });

  it('returns rejected content to draft and clears review metadata', async () => {
    repo.findById.mockResolvedValue({ id: 'content-1', status: 'UNDER_REVIEW' });
    await service.updateStatus('content-1', 'REJECTED', { id: 'reviewer-1', roles: ['HEALTH_REVIEWER'] });
    expect(repo.update).toHaveBeenCalledWith('content-1', {
      status: 'DRAFT', reviewerId: null, reviewedAt: null,
    });
  });

  it('sets publishedAt when an approved item is published', async () => {
    repo.findById.mockResolvedValue({ id: 'content-1', status: 'APPROVED' });
    await service.updateStatus('content-1', 'PUBLISHED', { id: 'manager-1', roles: ['CONTENT_MANAGER'] });
    expect(repo.update.mock.calls[0][1].status).toBe('PUBLISHED');
    expect(repo.update.mock.calls[0][1].publishedAt).toBeInstanceOf(Date);
  });

  it.each([
    ['DRAFT', 'PUBLISHED', ['SUPER_ADMIN']],
    ['PUBLISHED', 'APPROVED', ['SUPER_ADMIN']],
    ['ARCHIVED', 'DRAFT', ['SUPER_ADMIN']],
  ])('rejects transition %s -> %s', async (status, requested, roles) => {
    repo.findById.mockResolvedValue({ id: 'content-1', status });
    await expect(service.updateStatus('content-1', requested, { id: 'staff-1', roles })).rejects.toBeInstanceOf(ValidationError);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('rejects a valid transition for the wrong role', async () => {
    await expect(service.updateStatus('content-1', 'UNDER_REVIEW', { id: 'analyst-1', roles: ['ANALYST'] })).rejects.toBeInstanceOf(AuthorizationError);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('reports a missing content record', async () => {
    repo.findById.mockResolvedValue(null);
    await expect(service.updateStatus('missing', 'UNDER_REVIEW', { id: 'manager-1', roles: ['CONTENT_MANAGER'] })).rejects.toBeInstanceOf(NotFoundError);
  });
});
