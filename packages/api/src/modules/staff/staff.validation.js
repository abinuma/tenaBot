import { z } from 'zod';
import { ROLES } from '../../utils/constants.js';

export const ASSIGNABLE_STAFF_ROLES = Object.freeze(['SUPER_ADMIN', 'TRANSLATOR']);
const role = z.enum(ASSIGNABLE_STAFF_ROLES);
const roles = z.array(role).min(1).max(ASSIGNABLE_STAFF_ROLES.length).refine(values => new Set(values).size === values.length, {
  message: 'Roles must not contain duplicates',
});
const email = z.string().trim().toLowerCase().email().max(254);
const password = z.string().min(4).max(128);
const name = z.string().trim().min(1).max(100);
const languageCode = z.string().trim().toLowerCase().regex(/^[a-z]{2,3}$/);
const translatorLanguages = z
  .array(languageCode)
  .max(100)
  .refine(values => new Set(values).size === values.length, {
    message: 'Translator languages must not contain duplicates',
  });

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
    password: password.optional(),
    name: name.optional(),
    roles,
    translatorLanguages: translatorLanguages.default([]),
  })
  .strict()
  .superRefine((data, context) => {
    const isTranslator = data.roles.includes('TRANSLATOR');
    const isSuperAdmin = data.roles.includes('SUPER_ADMIN');

    if (isSuperAdmin && !data.password) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['password'],
        message: 'Password is required for Super Admin accounts.',
      });
    }

    if (isTranslator && data.translatorLanguages.length === 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['translatorLanguages'],
        message: 'Select at least one language for a translator.',
      });
    }
    if (!isTranslator && data.translatorLanguages.length > 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['translatorLanguages'],
        message: 'Languages can only be assigned to a translator.',
      });
    }
  });

export const updateStaffSchema = z
  .object({
    email: email.optional(),
    name: name.nullable().optional(),
    roles: roles.optional(),
    translatorLanguages: translatorLanguages.optional(),
  })
  .strict()
  .refine(data => Object.keys(data).length > 0, { message: 'At least one field must be provided' })
  .superRefine((data, context) => {
    if (
      data.roles &&
      data.translatorLanguages &&
      data.roles.includes('TRANSLATOR') &&
      data.translatorLanguages.length === 0
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['translatorLanguages'],
        message: 'Select at least one language for a translator.',
      });
    }
    if (
      data.roles &&
      data.translatorLanguages?.length &&
      !data.roles.includes('TRANSLATOR')
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['translatorLanguages'],
        message: 'Languages can only be assigned to a translator.',
      });
    }
  });

export const updateStaffActiveSchema = z.object({ isActive: z.boolean() }).strict();

export const updateStaffPasswordSchema = z.object({ password }).strict();
