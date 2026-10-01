import { z } from 'zod';
import { QUESTION_STATUSES } from '../../utils/constants.js';

const languageCode = z.string().trim().toLowerCase().regex(/^[a-z]{2,3}$/);
const pagination = {
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
};

export const questionIdParamsSchema = z.object({ id: z.string().uuid() }).strict();

export const createQuestionSchema = z
  .object({
    telegramChatId: z
      .string()
      .trim()
      .regex(/^[1-9]\d{0,19}$/, 'telegramChatId must be a positive integer'),
    langCode: languageCode,
    body: z.string().trim().min(1).max(5_000),
    categoryId: z.string().uuid().optional(),
  })
  .strict();

export const listQuestionsSchema = z
  .object({
    status: z.enum(QUESTION_STATUSES).optional(),
    ...pagination,
  })
  .strict();

export const createResponseSchema = z
  .object({
    body: z.string().trim().min(1).max(10_000),
  })
  .strict();
