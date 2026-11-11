import { z } from 'zod';

const languageCode = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z]{2,3}$/);
const slug = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .transform(value => value.normalize('NFC'));
const translationName = z.string().trim().min(1).max(150);
const profileOptionCode = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:_[a-z0-9]+)*$/)
  .max(40);
const targetAgeGroups = z
  .array(profileOptionCode)
  .max(100)
  .refine(values => new Set(values).size === values.length, {
    message: 'Age groups must be unique.',
  });
const targetGenders = z
  .array(z.enum(['male', 'female']))
  .max(2)
  .refine(values => new Set(values).size === values.length, { message: 'Genders must be unique.' });
const targetReligions = z
  .array(profileOptionCode)
  .max(100)
  .refine(values => new Set(values).size === values.length, {
    message: 'Religions must be unique.',
  });
const heading = z.string().trim().min(1).max(500).nullable().optional();
const submissionConfirmation = z.string().trim().min(1).max(2_000).nullable().optional();

const translation = z
  .object({ langCode: languageCode, name: translationName, heading, submissionConfirmation })
  .strict();

export const categoryIdParamsSchema = z.object({ id: z.string().uuid() }).strict();
export const categoryTranslationParamsSchema = z
  .object({ id: z.string().uuid(), langCode: languageCode })
  .strict();
export const getLocalizedCategoriesSchema = z
  .object({
    lang: languageCode,
    telegramChatId: z.coerce
      .string()
      .trim()
      .regex(/^[1-9]\d{0,19}$/)
      .optional(),
  })
  .strict();

export const createCategorySchema = z
  .object({
    slug,
    parentCategoryId: z.string().uuid().nullable().optional(),
    isActive: z.boolean().default(true),
    showAppDownload: z.boolean().default(false),
    showQuestionSubmission: z.boolean().default(false),
    actionType: z.enum(['TOPIC', 'APP_DOWNLOAD', 'QUESTION_SUBMISSION']).default('TOPIC'),
    targetAgeGroups: targetAgeGroups.default([]),
    targetGenders: targetGenders.default([]),
    targetReligions: targetReligions.default([]),
    translations: z
      .array(translation)
      .min(1)
      .refine(values => new Set(values.map(value => value.langCode)).size === values.length, {
        message: 'Translations must use unique language codes',
      }),
  })
  .strict();

export const updateCategorySchema = z
  .object({
    slug: slug.optional(),
    isActive: z.boolean().optional(),
    showAppDownload: z.boolean().optional(),
    showQuestionSubmission: z.boolean().optional(),
    parentCategoryId: z.string().uuid().nullable().optional(),
    actionType: z.enum(['TOPIC', 'APP_DOWNLOAD', 'QUESTION_SUBMISSION']).optional(),
    targetAgeGroups: targetAgeGroups.optional(),
    targetGenders: targetGenders.optional(),
    targetReligions: targetReligions.optional(),
  })
  .strict()
  .refine(data => Object.keys(data).length > 0, { message: 'At least one field must be provided' });

export const reorderCategoriesSchema = z.object({
  parentCategoryId: z.string().uuid().nullable(),
  categoryIds: z.array(z.string().uuid()).min(1).max(500)
    .refine(values => new Set(values).size === values.length, {
      message: 'Category IDs must be unique.',
    }),
  langCode: languageCode.optional(),
}).strict();

export const createTranslationSchema = translation;

export const updateTranslationSchema = z
  .object({ name: translationName.optional(), heading, submissionConfirmation })
  .strict()
  .refine(data => Object.keys(data).length > 0, { message: 'At least one field must be provided' });
