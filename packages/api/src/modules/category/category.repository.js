import db from '../../config/database.js';
import { Prisma } from '../../generated/prisma/index.js';

const TRANSLATION_SELECTION = Object.freeze({
  id: true,
  langCode: true,
  name: true,
  heading: true,
  submissionConfirmation: true,
  sortOrder: true,
  topicNumber: true,
  createdAt: true,
  updatedAt: true,
});

const CATEGORY_SELECTION = Object.freeze({
  id: true,
  slug: true,
  parentCategoryId: true,
  sourceLangCode: true,
  sortOrder: true,
  parent: { select: { id: true, slug: true } },
  subcategories: { select: { id: true, slug: true } },
  isActive: true,
  showAppDownload: true,
  showQuestionSubmission: true,
  actionType: true,
  targetAgeGroups: true,
  targetGenders: true,
  targetReligions: true,
  createdAt: true,
  updatedAt: true,
  translations: { select: TRANSLATION_SELECTION, orderBy: { langCode: 'asc' } },
  _count: { select: { contents: { where: { contentType: 'ARTICLE' } } } },
});

function exposeArticleCount(category) {
  if (!category) return category;
  const { _count, ...data } = category;
  return { ...data, articleCount: _count?.contents ?? 0 };
}

export class CategoryRepository {
  async findActiveLocalized(langCode) {
    const categories = await db.category.findMany({
      where: { isActive: true, translations: { some: { langCode } } },
      select: {
        id: true,
        slug: true,
        parentCategoryId: true,
        sortOrder: true,
        actionType: true,
        showAppDownload: true,
        showQuestionSubmission: true,
        targetGenders: true,
        targetAgeGroups: true,
        targetReligions: true,
        translations: {
          where: { langCode },
          select: { name: true, heading: true, submissionConfirmation: true, sortOrder: true },
        },
      },
    });
    return categories.sort(
      (a, b) =>
        ((a.sortOrder ?? 0) - (b.sortOrder ?? 0)) ||
        a.slug.localeCompare(b.slug) ||
        a.id.localeCompare(b.id)
    );
  }

  async findMany() {
    const categories = await db.category.findMany({
      select: CATEGORY_SELECTION,
      orderBy: [{ parentCategoryId: 'asc' }, { sortOrder: 'asc' }, { slug: 'asc' }, { id: 'asc' }],
    });
    return categories.map(exposeArticleCount);
  }

  async findById(id) {
    return db.category.findUnique({ where: { id }, select: CATEGORY_SELECTION });
  }

  async create(data) {
    const langCode = data.translations?.[0]?.langCode;
    const isRoot = !data.parentCategoryId;
    const isSingleGender = data.targetGenders?.length === 1;
    const gender = isSingleGender ? data.targetGenders[0] : null;

    const currentOrder = await db.category.aggregate({
      where: {
        parentCategoryId: data.parentCategoryId ?? null,
        ...(isRoot && gender ? { targetGenders: { has: gender } } : {}),
      },
      _max: { sortOrder: true },
    });
    const nextOrder = (currentOrder._max.sortOrder ?? -1) + 1;
    const nextTopicNumber = nextOrder + 1;
    const translationsWithOrder = (data.translations ?? []).map(t => ({
      ...t,
      sortOrder: t.sortOrder ?? nextOrder,
      topicNumber: t.topicNumber ?? nextTopicNumber,
    }));
    return db.category.create({
      data: {
        slug: data.slug,
        parentCategoryId: data.parentCategoryId ?? null,
        sourceLangCode: langCode ?? null,
        sortOrder: nextOrder,
        isActive: data.isActive,
        showAppDownload: data.showAppDownload,
        showQuestionSubmission: data.showQuestionSubmission,
        actionType: data.actionType,
        targetAgeGroups: data.targetAgeGroups,
        targetGenders: data.targetGenders,
        targetReligions: data.targetReligions,
        translations: { create: translationsWithOrder },
      },
      select: CATEGORY_SELECTION,
    });
  }

  async update(id, data) {
    const updateData = { ...data };
    if (Object.hasOwn(updateData, 'parentCategoryId')) {
      const existing = await db.category.findUnique({ where: { id }, select: { parentCategoryId: true } });
      if (existing?.parentCategoryId !== updateData.parentCategoryId) {
        const destinationOrder = await db.category.aggregate({
          where: { parentCategoryId: updateData.parentCategoryId },
          _max: { sortOrder: true },
        });
        updateData.sortOrder = (destinationOrder._max.sortOrder ?? -1) + 1;
      }
    }
    return db.category.update({ where: { id }, data: updateData, select: CATEGORY_SELECTION });
  }

  async reorderSiblings(parentCategoryId, categoryIds, langCode) {
    if (!categoryIds.length) return true;
    return db.$transaction(async transaction => {
      const matching = await transaction.category.findMany({
        where: { parentCategoryId, id: { in: categoryIds } },
        select: { id: true, sortOrder: true, slug: true },
      });
      if (matching.length !== categoryIds.length) {
        return false;
      }

      if (langCode) {
        const existingTranslations = await transaction.categoryTranslation.findMany({
          where: {
            langCode,
            categoryId: { in: categoryIds },
          },
          select: {
            categoryId: true,
            name: true,
            heading: true,
            description: true,
            submissionConfirmation: true,
          },
        });

        const translationMap = new Map(
          existingTranslations.map(t => [t.categoryId, t])
        );

        const slotCategories = [...matching].sort(
          (a, b) =>
            (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
            (a.slug || '').localeCompare(b.slug || '') ||
            a.id.localeCompare(b.id)
        );

        for (let i = 0; i < slotCategories.length; i++) {
          const targetSlotCategoryId = slotCategories[i].id;
          const sourceCategoryId = categoryIds[i];
          const sourceData = translationMap.get(sourceCategoryId);
          if (sourceData) {
            await transaction.categoryTranslation.update({
              where: {
                categoryId_langCode: {
                  categoryId: targetSlotCategoryId,
                  langCode,
                },
              },
              data: {
                name: sourceData.name,
                heading: sourceData.heading,
                description: sourceData.description,
                submissionConfirmation: sourceData.submissionConfirmation,
                sortOrder: slotCategories[i].sortOrder ?? i,
                topicNumber: (slotCategories[i].sortOrder ?? i) + 1,
              },
            });
          }
        }
      } else {
        const cases = categoryIds.map((id, index) => Prisma.sql`WHEN ${id} THEN ${index}::integer`);
        await transaction.$executeRaw`
          UPDATE "Category"
          SET "sortOrder" = CASE "id"
            ${Prisma.join(cases, ' ')}
          END
          WHERE "id" IN (${Prisma.join(categoryIds)})
        `;
      }
      return true;
    }, { timeout: 30000, maxWait: 15000 });
  }

  async delete(id) {
    return db.$transaction(async transaction => {
      const category = await transaction.category.findUnique({
        where: { id },
        select: { id: true, parentCategoryId: true, targetGenders: true },
      });
      if (!category) return null;

      const allCategories = await transaction.category.findMany({
        select: { id: true, parentCategoryId: true },
      });
      const getDescendantIds = parentId => {
        const directChildren = allCategories.filter(c => c.parentCategoryId === parentId);
        const descendants = [];
        for (const child of directChildren) {
          descendants.push(...getDescendantIds(child.id));
          descendants.push(child.id);
        }
        return descendants;
      };

      const descendantIds = getDescendantIds(id);
      for (const childId of descendantIds) {
        await transaction.category.delete({ where: { id: childId } });
      }

      const deleted = await transaction.category.delete({
        where: { id },
        select: { id: true, slug: true },
      });

      const isRoot = !category.parentCategoryId;
      const rootGender = isRoot && category.targetGenders?.length === 1 ? category.targetGenders[0] : null;

      const remainingSiblings = await transaction.category.findMany({
        where: {
          parentCategoryId: category.parentCategoryId,
          ...(isRoot
            ? rootGender
              ? { targetGenders: { has: rootGender } }
              : {}
            : {}),
        },
        orderBy: [{ sortOrder: 'asc' }, { slug: 'asc' }, { id: 'asc' }],
        select: { id: true },
      });

      if (remainingSiblings.length > 0) {
        const cases = remainingSiblings.map((c, index) => Prisma.sql`WHEN ${c.id} THEN ${index}::integer`);
        const topicCases = remainingSiblings.map((c, index) => Prisma.sql`WHEN ${c.id} THEN ${(index + 1)}::integer`);
        const siblingIds = remainingSiblings.map(c => c.id);

        await transaction.$executeRaw`
          UPDATE "Category"
          SET "sortOrder" = CASE "id"
            ${Prisma.join(cases, ' ')}
          END
          WHERE "id" IN (${Prisma.join(siblingIds)})
        `;

        await transaction.$executeRaw`
          UPDATE "CategoryTranslation"
          SET "sortOrder" = CASE "categoryId"
            ${Prisma.join(cases, ' ')}
          END,
          "topicNumber" = CASE "categoryId"
            ${Prisma.join(topicCases, ' ')}
          END
          WHERE "categoryId" IN (${Prisma.join(siblingIds)})
        `;
      }

      return deleted;
    }, { timeout: 30000, maxWait: 15000 });
  }

  async createTranslation(categoryId, data) {
    const category = await db.category.findUnique({
      where: { id: categoryId },
      select: {
        sortOrder: true,
        parentCategoryId: true,
        targetGenders: true,
        translations: { select: { topicNumber: true } },
      },
    });
    const nextSortOrder = category?.sortOrder ?? 0;
    const existingTopicNumber = category?.translations?.find(t => t.topicNumber > 0)?.topicNumber;
    const nextTopicNumber = existingTopicNumber ?? (nextSortOrder + 1);

    return db.categoryTranslation.create({
      data: {
        categoryId,
        ...data,
        sortOrder: data.sortOrder ?? nextSortOrder,
        topicNumber: data.topicNumber ?? nextTopicNumber,
      },
      select: TRANSLATION_SELECTION,
    });
  }

  async updateTranslation(categoryId, langCode, data) {
    return db.categoryTranslation.update({
      where: { categoryId_langCode: { categoryId, langCode } },
      data,
      select: TRANSLATION_SELECTION,
    });
  }

  async deleteTranslation(categoryId, langCode) {
    return db.$transaction(async transaction => {
      const category = await transaction.category.findUnique({
        where: { id: categoryId },
        select: { id: true, parentCategoryId: true, targetGenders: true },
      });
      const deleted = await transaction.categoryTranslation.delete({
        where: { categoryId_langCode: { categoryId, langCode } },
      });
      if (!category) return deleted;

      const isRoot = !category.parentCategoryId;
      const rootGender = isRoot && category.targetGenders?.length === 1 ? category.targetGenders[0] : null;

      const remainingTranslations = await transaction.categoryTranslation.findMany({
        where: {
          langCode,
          category: {
            parentCategoryId: category.parentCategoryId,
            ...(isRoot && rootGender ? { targetGenders: { has: rootGender } } : {}),
          },
        },
        orderBy: [{ sortOrder: 'asc' }, { categoryId: 'asc' }],
        select: { categoryId: true },
      });

      if (remainingTranslations.length > 0) {
        const cases = remainingTranslations.map((t, index) => Prisma.sql`WHEN ${t.categoryId} THEN ${index}::integer`);
        const topicCases = remainingTranslations.map((t, index) => Prisma.sql`WHEN ${t.categoryId} THEN ${(index + 1)}::integer`);
        const catIds = remainingTranslations.map(t => t.categoryId);

        await transaction.$executeRaw`
          UPDATE "CategoryTranslation"
          SET "sortOrder" = CASE "categoryId"
            ${Prisma.join(cases, ' ')}
          END,
          "topicNumber" = CASE "categoryId"
            ${Prisma.join(topicCases, ' ')}
          END
          WHERE "langCode" = ${langCode} AND "categoryId" IN (${Prisma.join(catIds)})
        `;
      }

      return deleted;
    }, { timeout: 30000, maxWait: 15000 });
  }

  async isLanguageActive(code) {
    return db.language.findFirst({ where: { code, isActive: true }, select: { code: true } });
  }

  async activeProfileOptionCodes(type, codes) {
    if (codes.length === 0) return [];
    const options = await db.profileOption.findMany({
      where: { type, code: { in: codes }, isActive: true },
      select: { code: true },
    });
    return options.map(option => option.code);
  }

  async findProfileByTelegramChatId(telegramChatId) {
    return db.user.findUnique({
      where: { telegramChatId },
      select: { profile: { select: { age: true, gender: true, religion: true } } },
    });
  }

  async findHierarchyIds() {
    return db.category.findMany({ select: { id: true, parentCategoryId: true } });
  }

  async hasSubcategories(id) {
    return db.category.findFirst({ where: { parentCategoryId: id }, select: { id: true } });
  }

  async hasSubcategoriesInLanguage(id, langCode) {
    return db.category.findFirst({
      where: {
        parentCategoryId: id,
        translations: { some: { langCode } },
      },
      select: { id: true },
    });
  }

  async findChildren(parentCategoryId) {
    return db.category.findMany({
      where: { parentCategoryId },
      select: { id: true },
    });
  }

  async hasTopicChild(parentCategoryId) {
    return db.category.findFirst({
      where: { parentCategoryId, actionType: 'TOPIC', isActive: true },
      select: { id: true },
    });
  }

  async hasQuestionSubmissionChild(parentCategoryId, excludeCategoryId) {
    return db.category.findFirst({
      where: {
        parentCategoryId,
        actionType: 'QUESTION_SUBMISSION',
        ...(excludeCategoryId ? { id: { not: excludeCategoryId } } : {}),
      },
      select: { id: true },
    });
  }

  async hasAppDownloadChild(parentCategoryId, excludeCategoryId) {
    return db.category.findFirst({
      where: {
        parentCategoryId,
        actionType: 'APP_DOWNLOAD',
        ...(excludeCategoryId ? { id: { not: excludeCategoryId } } : {}),
      },
      select: { id: true },
    });
  }

  async hasContent(id) {
    return db.content.findFirst({ where: { categoryId: id }, select: { id: true } });
  }

  async hasArticleContent(id) {
    return db.content.findFirst({
      where: { categoryId: id, contentType: 'ARTICLE' },
      select: { id: true },
    });
  }
}

export default new CategoryRepository();
