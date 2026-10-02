import { z } from 'zod';
import { CONTENT_STATUSES, TRANSLATION_STATUSES } from '../../utils/constants.js';

const languageCode = z.string().trim().toLowerCase().regex(/^[a-z]{2,3}$/);
const title = z.string().trim().min(1).max(250);
const body = z.string().trim().min(1).max(20_000);
const mediaUrl = z.string().url().max(2_000).nullable().optional();
const translationStatus = z.enum(TRANSLATION_STATUSES);
const pagination = {
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
};

const translation = z
  .object({ langCode: languageCode, title, body, mediaUrl })
  .strict();

export const contentIdParamsSchema = z.object({ id: z.string().uuid() }).strict();

export const getPublishedContentSchema = z
  .object({
    categoryId: z.string().uuid().optional(),
    categoryIds: z.string().transform(value => value.split(',').filter(Boolean)).pipe(z.array(z.string().uuid()).min(1).max(100)).optional(),
    contentType: z.enum(['ARTICLE', 'INTRODUCTION']).optional(),
    rootContent: z.enum(['true']).optional(),
    lang: languageCode,
    ...pagination,
  })
  .strict()
  .refine(value => {
    const selectorCount = Number(Boolean(value.categoryId))
      + Number(Boolean(value.categoryIds?.length))
      + Number(Boolean(value.rootContent));
    return selectorCount === 1 && (!value.rootContent || !value.contentType || value.contentType === 'INTRODUCTION');
  }, {
    message: 'Provide exactly one content location; rootContent is only valid for introductions.',
    path: ['categoryId'],
  });

export const listContentSchema = z.object({
  categoryId: z.string().uuid().optional(),
  contentType: z.enum(['ARTICLE', 'INTRODUCTION']).optional(),
  contentStatus: z.enum(CONTENT_STATUSES).optional(),
  translationStatus: translationStatus.optional(),
  translationLangCode: languageCode.optional(),
  ...pagination,
}).strict();

export const createContentSchema = z
  .object({
    categoryId: z.string().uuid().nullable().optional(),
    contentType: z.enum(['ARTICLE', 'INTRODUCTION']).default('ARTICLE'),
    translations: z
      .array(translation)
      .min(1)
      .refine(values => new Set(values.map(value => value.langCode)).size === values.length, {
        message: 'Translations must use unique language codes',
      }),
  })
  .strict()
  .refine(value => value.categoryId || value.contentType === 'INTRODUCTION', {
    message: 'Articles require a category; only introductions can be placed at the root level.',
    path: ['categoryId'],
  });

export const updateContentSchema = z
  .object({ categoryId: z.string().uuid().nullable().optional() })
  .strict()
  .refine(data => Object.keys(data).length > 0, { message: 'At least one field must be provided' });

export const updateContentStatusSchema = z.object({ status: z.enum(CONTENT_STATUSES) }).strict();
