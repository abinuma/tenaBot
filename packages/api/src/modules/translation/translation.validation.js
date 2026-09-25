import { z } from 'zod';
import { TRANSLATION_STATUSES } from '../../utils/constants.js';

const languageCode = z.string().trim().toLowerCase().regex(/^[a-z]{2,3}$/);
const title = z.string().trim().min(1).max(250);
const body = z.string().trim().min(1).max(20_000);
const mediaUrl = z.string().url().max(2_000).nullable().optional();
const translationStatus = z.enum(TRANSLATION_STATUSES);
const pagination = {
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
};

export const contentIdParamsSchema = z.object({ contentId: z.string().uuid() }).strict();

export const translationParamsSchema = z
  .object({ contentId: z.string().uuid(), langCode: languageCode })
  .strict();

export const listTranslationsSchema = z.object({ ...pagination }).strict();

export const createTranslationSchema = z
  .object({ langCode: languageCode, title, body, mediaUrl })
  .strict();

export const updateTranslationSchema = z
  .object({
    title: title.optional(),
    body: body.optional(),
    mediaUrl,
  })
  .strict()
  .refine(data => Object.keys(data).length > 0, { message: 'At least one field must be provided' });

export const updateTranslationStatusSchema = z
  .object({ status: translationStatus })
  .strict();
