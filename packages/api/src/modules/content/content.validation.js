import { z } from 'zod';
import { CONTENT_STATUSES, TRANSLATION_STATUSES } from '../../utils/constants.js';

const languageCode = z.string().trim().toLowerCase().regex(/^[a-z]{2,3}$/);
const title = z.string().trim().min(1).max(250);
const body = z.string().trim().min(1).max(20_000);
const mediaUrl = z.string().url().max(2_000).nullable().optional();
const translationStatus = z.enum(TRANSLATION_STATUSES);
const pagination = {
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
};

const translation = z
  .object({ langCode: languageCode, title, body, mediaUrl, status: translationStatus.default('DRAFT') })
  .strict();

export const contentIdParamsSchema = z.object({ id: z.string().uuid() }).strict();

export const getPublishedContentSchema = z
  .object({ categoryId: z.string().uuid(), lang: languageCode, ...pagination })
  .strict();

export const listContentSchema = z.object({ categoryId: z.string().uuid().optional(), ...pagination }).strict();

export const createContentSchema = z
  .object({
    categoryId: z.string().uuid(),
    translations: z
      .array(translation)
      .min(1)
      .refine(values => new Set(values.map(value => value.langCode)).size === values.length, {
        message: 'Translations must use unique language codes',
      }),
  })
  .strict();

export const updateContentSchema = z
  .object({ categoryId: z.string().uuid().optional() })
  .strict()
  .refine(data => Object.keys(data).length > 0, { message: 'At least one field must be provided' });

export const updateContentStatusSchema = z.object({ status: z.enum(CONTENT_STATUSES) }).strict();
