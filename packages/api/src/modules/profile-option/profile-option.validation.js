import { z } from 'zod';

export const PROFILE_OPTION_TYPES = Object.freeze({
  'age-groups': 'AGE_GROUP',
  religions: 'RELIGION',
});
const code = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:_[a-z0-9]+)*$/).max(40);
const languageCode = z.string().trim().toLowerCase().regex(/^[a-z]{2,3}$/);
const translation = z.object({ langCode: languageCode, label: z.string().trim().min(1).max(150) }).strict();
const uniqueTranslations = values => new Set(values.map(value => value.langCode)).size === values.length;
export const profileOptionTypeParamsSchema = z.object({ type: z.enum(['age-groups', 'religions']) }).strict();
export const profileOptionParamsSchema = z.object({
  type: z.enum(['age-groups', 'religions']),
  id: z.string().trim().min(1).max(50),
}).strict();
export const profileOptionListQuerySchema = z.object({
  lang: languageCode.default('en'),
}).strict();
export const createProfileOptionSchema = z.object({
  code,
  sortOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
  translations: z.array(translation).min(1).refine(uniqueTranslations, { message: 'Translation languages must be unique.' }),
}).strict();
export const updateProfileOptionSchema = z.object({
  code: code.optional(),
  sortOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
  translations: z.array(translation).min(1).refine(uniqueTranslations, { message: 'Translation languages must be unique.' }).optional(),
}).strict().refine(data => Object.keys(data).length > 0, { message: 'At least one field must be provided.' });
