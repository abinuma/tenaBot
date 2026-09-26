import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { validate } from '../../src/middleware/validate.js';
import { authorize } from '../../src/middleware/authorize.js';
import { AuthenticationError, AuthorizationError, ValidationError } from '../../src/utils/apiError.js';

function response() {
  return { status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() };
}

describe('validate middleware', () => {
  it('stores parsed data on req.validated and calls next', async () => {
    const req = { body: { page: '4' } };
    const next = vi.fn();
    await validate(z.object({ page: z.coerce.number() }))(req, response(), next);
    expect(req.validated.body).toEqual({ page: 4 });
    expect(next).toHaveBeenCalledWith();
  });

  it('passes structured validation issues to next', async () => {
    const next = vi.fn();
    await validate(z.object({ email: z.string().email() }))({ body: { email: 'bad' } }, response(), next);
    expect(next).toHaveBeenCalledWith(expect.any(ValidationError));
    expect(next.mock.calls[0][0].details).toEqual([
      { field: 'email', message: expect.any(String) },
    ]);
  });

  it('rejects missing schemas and invalid sources at construction', () => {
    expect(() => validate(null)).toThrow(TypeError);
    expect(() => validate(z.object({}), 'headers')).toThrow(/source must be one of/);
  });
});

describe('authorize middleware', () => {
  it('requires configured roles', () => {
    expect(() => authorize()).toThrow(/at least one allowed role/);
    expect(() => authorize('NOT_A_ROLE')).toThrow(/unknown role/);
  });

  it('returns authentication error when no staff identity is present', () => {
    const next = vi.fn();
    authorize('SUPER_ADMIN')({}, response(), next);
    expect(next).toHaveBeenCalledWith(expect.any(AuthenticationError));
  });

  it('rejects staff without an allowed role', () => {
    const next = vi.fn();
    authorize('SUPER_ADMIN')({ staff: { roles: ['ANALYST'] } }, response(), next);
    expect(next).toHaveBeenCalledWith(expect.any(AuthorizationError));
  });

  it('accepts a staff member with an allowed role', () => {
    const next = vi.fn();
    authorize('CONTENT_MANAGER', 'SUPER_ADMIN')({ staff: { roles: ['CONTENT_MANAGER'] } }, response(), next);
    expect(next).toHaveBeenCalledWith();
  });
});
