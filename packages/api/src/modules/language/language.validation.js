import { z } from 'zod';

const languageCode = z.string().trim().toLowerCase().regex(/^[a-z]{2,3}$/);
const languageName = z.string().trim().min(1).max(100);
export const languageCodeParamsSchema = z.object({ code: languageCode }).strict();
export const createLanguageSchema = z.object({ code: languageCode, name: languageName, isActive: z.boolean().default(true) }).strict();
export const updateLanguageSchema = z.object({
  code: languageCode.optional(),
  name: languageName.optional(),
  isActive: z.boolean().optional(),
}).strict().refine(data => Object.keys(data).length > 0, { message: 'At least one field must be provided.' });
