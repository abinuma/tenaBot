import { beforeEach, describe, expect, it, vi } from 'vitest';

const { repo, audit, authRepo, hash } = vi.hoisted(() => ({
  repo: { findMany: vi.fn(), count: vi.fn(), create: vi.fn(), findById: vi.fn(), update: vi.fn(), updatePassword: vi.fn(), delete: vi.fn() },
  audit: { log: vi.fn() }, authRepo: { revokeAllStaffSessions: vi.fn(), invalidateUnusedMagicLinks: vi.fn() }, hash: vi.fn(),
}));
vi.mock('bcrypt', () => ({ default: { hash } }));
vi.mock('../../src/modules/staff/staff.repository.js', () => ({ default: repo }));
vi.mock('../../src/modules/audit/audit.service.js', () => ({ default: audit }));
vi.mock('../../src/modules/auth/auth.repository.js', () => ({ default: authRepo }));
const { StaffService } = await import('../../src/modules/staff/staff.service.js');
const { ConflictError, NotFoundError, ValidationError } = await import('../../src/utils/apiError.js');

describe('StaffService', () => {
  let service;
  beforeEach(() => {
    vi.clearAllMocks(); service = new StaffService(); hash.mockResolvedValue('hashed-password'); audit.log.mockResolvedValue(undefined);
  });
  it('lists staff as DTOs with role names and pagination', async () => {
    repo.findMany.mockResolvedValue([{ id: 'staff-1', roles: [{ role: 'ANALYST' }] }]); repo.count.mockResolvedValue(1);
    await expect(service.list({ page: '2', limit: '10' })).resolves.toEqual({
      staff: [{ id: 'staff-1', roles: ['ANALYST'], translatorLanguages: [] }], pagination: { page: 2, limit: 10, total: 1 },
    });
  });
  it('hashes new staff passwords and audits created roles', async () => {
    repo.create.mockResolvedValue({ id: 'staff-2', email: 'new@example.test', roles: [{ role: 'ANALYST' }] });
    await expect(service.create({ email: 'new@example.test', password: 'password', name: 'New', roles: ['ANALYST'] }, 'admin-1')).resolves.toEqual({
      id: 'staff-2', email: 'new@example.test', roles: ['ANALYST'], translatorLanguages: [],
    });
    expect(hash).toHaveBeenCalledWith('password', 12);
    expect(repo.create.mock.calls[0][0]).toMatchObject({ email: 'new@example.test', passwordHash: 'hashed-password' });
    expect(audit.log).toHaveBeenCalledWith('admin-1', 'STAFF_CREATED', 'Staff', 'staff-2', { email: 'new@example.test', roles: ['ANALYST'], translatorLanguages: [] });
  });
  it('maps duplicate email errors on create and update', async () => {
    repo.create.mockRejectedValue({ code: 'P2002' });
    await expect(service.create({ email: 'used@example.test', password: 'password', roles: [] }, 'admin-1')).rejects.toBeInstanceOf(ConflictError);
    repo.findById.mockResolvedValue({ id: 'staff-1', roles: [] }); repo.update.mockRejectedValue({ code: 'P2002' });
    await expect(service.update('staff-1', { email: 'used@example.test' }, 'admin-1')).rejects.toBeInstanceOf(ConflictError);
  });
  it('updates a staff record and audits changed fields', async () => {
    repo.findById.mockResolvedValue({ id: 'staff-1', roles: [{ role: 'ANALYST' }] });
    repo.update.mockResolvedValue({ id: 'staff-1', email: 'updated@example.test', roles: [{ role: 'ANALYST' }] });
    await expect(service.update('staff-1', { email: 'updated@example.test' }, 'admin-1')).resolves.toMatchObject({ roles: ['ANALYST'] });
    expect(audit.log).toHaveBeenCalledWith('admin-1', 'STAFF_UPDATED', 'Staff', 'staff-1', { changedFields: ['email'] });
  });
  it('prevents a Super Admin from removing their own role or deactivating themselves', async () => {
    repo.findById.mockResolvedValue({ id: 'admin-1', roles: [{ role: 'SUPER_ADMIN' }] });
    await expect(service.update('admin-1', { roles: ['ANALYST'] }, 'admin-1')).rejects.toBeInstanceOf(ValidationError);
    await expect(service.setActive('admin-1', false, 'admin-1')).rejects.toBeInstanceOf(ValidationError);
    expect(repo.update).not.toHaveBeenCalled();
  });
  it('activates or deactivates staff and audits the selected state', async () => {
    repo.findById.mockResolvedValue({ id: 'staff-1', roles: [] }); repo.update.mockResolvedValue({ id: 'staff-1', isActive: false, roles: [] });
    await expect(service.setActive('staff-1', false, 'admin-1')).resolves.toEqual({ id: 'staff-1', isActive: false, roles: [], translatorLanguages: [] });
    expect(audit.log).toHaveBeenCalledWith('admin-1', 'STAFF_DEACTIVATED', 'Staff', 'staff-1', { isActive: false });
    repo.update.mockResolvedValue({ id: 'staff-1', isActive: true, roles: [] });
    await service.setActive('staff-1', true, 'admin-1');
    expect(audit.log).toHaveBeenLastCalledWith('admin-1', 'STAFF_ACTIVATED', 'Staff', 'staff-1', { isActive: true });
  });
  it('hashes password resets, revokes sessions and writes an audit record', async () => {
    repo.findById.mockResolvedValue({ id: 'staff-1', roles: [] }); repo.updatePassword.mockResolvedValue(undefined); authRepo.revokeAllStaffSessions.mockResolvedValue(undefined);
    await service.updatePassword('staff-1', 'new-password', 'admin-1');
    expect(hash).toHaveBeenCalledWith('new-password', 12);
    expect(repo.updatePassword).toHaveBeenCalledWith('staff-1', 'hashed-password');
    expect(authRepo.revokeAllStaffSessions).toHaveBeenCalledWith('staff-1');
    expect(audit.log).toHaveBeenCalledWith('admin-1', 'STAFF_PASSWORD_RESET', 'Staff', 'staff-1');
  });
  it('reports a missing staff account', async () => {
    repo.findById.mockResolvedValue(null);
    await expect(service.setActive('missing', true, 'admin-1')).rejects.toBeInstanceOf(NotFoundError);
  });
});
