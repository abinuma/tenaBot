import { z } from 'zod';

const telegramChatId = z
  .coerce
  .string()
  .trim()
  .regex(/^[1-9]\d{0,19}$/, 'telegramChatId must be a positive integer');

const languageCode = z.string().trim().toLowerCase().regex(/^[a-z]{2,3}$/);
const profileText = z.string().trim().min(1).max(100);

export const registerUserSchema = z
  .object({
    telegramChatId,
    langCode: languageCode,
  })
  .strict();

export const telegramChatIdParamsSchema = z.object({ telegramChatId }).strict();

export const updateProfileSchema = z
  .object({
    gender: profileText.nullable().optional(),
    audience: profileText.nullable().optional(),
  })
  .strict()
  .refine(data => Object.keys(data).length > 0, { message: 'At least one field must be provided' });
