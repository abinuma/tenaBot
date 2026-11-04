import { z } from 'zod';

const languageCode = z.string().trim().toLowerCase().regex(/^[a-z]{2,3}$/);

export const questionSubmissionSettingsQuerySchema = z.object({ lang: languageCode }).strict();
export const questionSubmissionSettingsParamsSchema = z.object({ langCode: languageCode }).strict();
export const updateQuestionSubmissionSettingsSchema = z.object({
  buttonLabel: z.string().trim().min(1).max(50),
  confirmationMessage: z.string().trim().min(1).max(2000),
}).strict();
