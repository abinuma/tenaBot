import { z } from 'zod';

const languageCode = z.string().trim().toLowerCase().regex(/^[a-z]{2,3}$/);
const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100);
const translationName = z.string().trim().min(1).max(150);
const heading = z.string().trim().min(1).max(500).nullable().optional();
const description = z.string().trim().min(1).max(2_000).nullable().optional();

const translation = z
  .object({ langCode: languageCode, name: translationName, heading, description })
  .strict();

export const categoryIdParamsSchema = z.object({ id: z.string().uuid() }).strict();
export const categoryTranslationParamsSchema = z
  .object({ id: z.string().uuid(), langCode: languageCode })
  .strict();
export const getLocalizedCategoriesSchema = z.object({ lang: languageCode }).strict();

export const createCategorySchema = z
  .object({
    slug,
    parentCategoryId: z.string().uuid().nullable().optional(),
    isActive: z.boolean().default(true),
    translations: z
      .array(translation)
      .min(1)
      .refine(values => new Set(values.map(value => value.langCode)).size === values.length, {
        message: 'Translations must use unique language codes',
      }),
  })
  .strict();

export const updateCategorySchema = z
  .object({ slug: slug.optional(), isActive: z.boolean().optional(), parentCategoryId: z.string().uuid().nullable().optional() })
  .strict()
  .refine(data => Object.keys(data).length > 0, { message: 'At least one field must be provided' });

export const createTranslationSchema = translation;

export const updateTranslationSchema = z
  .object({ name: translationName.optional(), heading, description })
  .strict()
  .refine(data => Object.keys(data).length > 0, { message: 'At least one field must be provided' });
