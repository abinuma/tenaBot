import { z } from 'zod';

const languageCode = z.string().trim().toLowerCase().regex(/^[a-z]{2,3}$/);

export const appDownloadSettingsQuerySchema = z
  .object({ lang: languageCode, gender: z.enum(['generic', 'male', 'female']).default('generic') })
  .strict();
export const appDownloadSettingsParamsSchema = z
  .object({ langCode: languageCode, audienceGender: z.enum(['male', 'female']) })
  .strict();
export const updateAppDownloadSettingsSchema = z
  .object({
    prompt: z.string().trim().min(1).max(500),
    appStoreLabel: z.string().trim().min(1).max(50),
    playStoreLabel: z.string().trim().min(1).max(50),
  })
  .strict();
