import { z } from 'zod';

const telegramChatId = z
  .coerce
  .string()
  .trim()
  .regex(/^[1-9]\d{0,19}$/, 'telegramChatId must be a positive integer');

const languageCode = z.string().trim().toLowerCase().regex(/^[a-z]{2,3}$/);
const profileText = z.string().trim().min(1).max(100);
const profileOptionCode = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:_[a-z0-9]+)*$/).max(40);
const gender = z.enum(['male', 'female']);
const telegramUserId = z
  .string()
  .trim()
  .regex(/^[1-9]\d{0,19}$/, 'telegramUserId must be a positive integer')
  .nullable()
  .optional();
const telegramUsername = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_]{5,32}$/, 'telegramUsername must be a valid Telegram username')
  .nullable()
  .optional();
const telegramName = z.string().trim().min(1).max(64).nullable().optional();

export const registerUserSchema = z
  .object({
    telegramChatId,
    langCode: languageCode,
    telegramUserId,
    telegramUsername,
    firstName: telegramName,
    lastName: telegramName,
  })
  .strict();

export const telegramChatIdParamsSchema = z.object({ telegramChatId }).strict();

export const updateProfileSchema = z
  .object({
    age: profileOptionCode.nullable().optional(),
    gender: gender.nullable().optional(),
    religion: profileOptionCode.nullable().optional(),
    audience: profileText.nullable().optional(),
  })
  .strict()
  .refine(data => Object.keys(data).length > 0, { message: 'At least one field must be provided' });
