import { z } from 'zod';
import { TRANSLATION_STATUSES } from '../../utils/constants.js';

const languageCode = z.string().trim().toLowerCase().regex(/^[a-z]{2,3}$/);
const translationKey = z.string().trim().min(1).max(255);
const translationValue = z.string().max(20_000);
const translationStatus = z.enum(TRANSLATION_STATUSES);

const pagination = {
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(200).default(50),
};

export const botSystemTextsQuerySchema = z
  .object({
    lang: languageCode.optional(),
  })
  .strict();

export const listAdminSystemTextsQuerySchema = z
  .object({
    ...pagination,
    langCode: languageCode.optional(),
    search: z.string().trim().max(100).optional(),
    status: translationStatus.optional(),
  })
  .strict();

export const saveSystemTextSchema = z
  .object({
    langCode: languageCode,
    key: translationKey,
    value: translationValue,
    status: translationStatus.optional(),
  })
  .strict();

export const batchSaveSystemTextSchema = z
  .object({
    langCode: languageCode,
    translations: z
      .array(
        z.object({
          key: translationKey,
          value: translationValue,
          status: translationStatus.optional(),
        })
      )
      .min(1)
      .max(500),
  })
  .strict();

export const updateStatusSchema = z
  .object({
    status: translationStatus,
  })
  .strict();

export const idParamSchema = z
  .object({
    id: z.string().min(1),
  })
  .strict();
