import { z } from 'zod';
import { ROLES } from '../../utils/constants.js';

const role = z.enum(ROLES);
const roles = z.array(role).min(1).max(ROLES.length).refine(values => new Set(values).size === values.length, {
  message: 'Roles must not contain duplicates',
});
const email = z.string().trim().toLowerCase().email().max(254);
const password = z.string().min(12).max(128);
const name = z.string().trim().min(1).max(100);

export const staffIdParamsSchema = z.object({ id: z.string().uuid() }).strict();

export const listStaffSchema = z
  .object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
  })
  .strict();

export const createStaffSchema = z
  .object({
    email,
    password,
    name: name.optional(),
    roles,
  })
  .strict();

export const updateStaffSchema = z
  .object({
    email: email.optional(),
    name: name.nullable().optional(),
    roles: roles.optional(),
  })
  .strict()
  .refine(data => Object.keys(data).length > 0, { message: 'At least one field must be provided' });

export const updateStaffActiveSchema = z.object({ isActive: z.boolean() }).strict();

export const updateStaffPasswordSchema = z.object({ password }).strict();
