import { ConflictError, NotFoundError, ValidationError } from '../../utils/apiError.js';
import auditService from '../audit/audit.service.js';
import categoryRepository from './category.repository.js';

function toLocalizedCategory(category) {
  const [translation] = category.translations;
  return { id: category.id, slug: category.slug, parentCategoryId: category.parentCategoryId, ...translation };
}

export class CategoryService {
  async listLocalized(langCode, telegramChatId) {
    await this.requireActiveLanguage(langCode);
    const categories = await categoryRepository.findActiveLocalized(langCode);
    if (!telegramChatId) return categories.map(toLocalizedCategory);

    const user = await categoryRepository.findProfileByTelegramChatId(telegramChatId);
    if (!user) throw new NotFoundError('User not found.');
    const profile = user.profile ?? {};
    const matchesAudience = category =>
      (!category.targetAgeGroups?.length || category.targetAgeGroups.includes(profile.age)) &&
      (!category.targetGenders?.length || category.targetGenders.includes(profile.gender)) &&
      (!category.targetReligions?.length || category.targetReligions.includes(profile.religion));

    const visibleIds = new Set();
    const unresolved = new Map(categories.map(category => [category.id, category]));
    while (unresolved.size) {
      let progressed = false;
      for (const [id, category] of unresolved) {
        if (category.parentCategoryId && !visibleIds.has(category.parentCategoryId)) continue;
        if (matchesAudience(category)) visibleIds.add(id);
        unresolved.delete(id);
        progressed = true;
      }
      if (!progressed) break;
    }

    return categories
      .filter(category => visibleIds.has(category.id))
      .map(toLocalizedCategory);
  }

  async list() {
    return categoryRepository.findMany();
  }

  async get(id) {
    return this.requireCategory(id);
  }

  async create(data, actorId) {
    if (data.parentCategoryId) await this.requireCategory(data.parentCategoryId);
    await this.requireActiveLanguages(data.translations.map(({ langCode }) => langCode));
    await this.requireActiveTargetOptions(data);
    try {
      const category = await categoryRepository.create(data);
      await auditService.log(actorId, 'CATEGORY_CREATED', 'Category', category.id, {
        slug: category.slug,
        parentCategoryId: category.parentCategoryId,
        translationLanguages: category.translations.map(({ langCode }) => langCode),
      });
      return category;
    } catch (err) {
      if (err?.code === 'P2002') throw new ConflictError('A category with this slug already exists.');
      throw err;
    }
  }

  async update(id, data, actorId) {
    const existing = await this.requireCategory(id);
    await this.requireActiveTargetOptions(data, existing);
    if (data.parentCategoryId) {
      if (data.parentCategoryId === id) throw new ValidationError('A topic cannot be its own subtopic parent.');
      await this.requireCategory(data.parentCategoryId);
      const hierarchy = await categoryRepository.findHierarchyIds();
      const parentById = new Map(hierarchy.map(category => [category.id, category.parentCategoryId]));
      for (let parentId = data.parentCategoryId; parentId; parentId = parentById.get(parentId)) {
        if (parentId === id) throw new ValidationError('A topic cannot be moved below one of its own descendants.');
      }
    }
    try {
      const category = await categoryRepository.update(id, data);
      await auditService.log(actorId, 'CATEGORY_UPDATED', 'Category', category.id, {
        changedFields: Object.keys(data),
      });
      return category;
    } catch (err) {
      if (err?.code === 'P2002') throw new ConflictError('A category with this slug already exists.');
      throw err;
    }
  }

  async remove(id, actorId) {
    const category = await this.requireCategory(id);
    if (await categoryRepository.hasSubcategories(id)) {
      throw new ConflictError('Topics with subtopics cannot be deleted. Delete their subtopics first.');
    }
    try {
      await categoryRepository.delete(id);
      await auditService.log(actorId, 'CATEGORY_DELETED', 'Category', id, { slug: category.slug });
    } catch (err) {
      if (err?.code === 'P2003') {
        throw new ConflictError('Categories with content cannot be deleted. Deactivate the category instead.');
      }
      throw err;
    }
  }

  async createTranslation(id, data, actorId) {
    await this.requireCategory(id);
    await this.requireActiveLanguage(data.langCode);
    try {
      const translation = await categoryRepository.createTranslation(id, data);
      await auditService.log(actorId, 'CATEGORY_TRANSLATION_CREATED', 'Category', id, {
        langCode: translation.langCode,
      });
      return translation;
    } catch (err) {
      if (err?.code === 'P2002') {
        throw new ConflictError('This category already has a translation for that language.');
      }
      throw err;
    }
  }

  async updateTranslation(id, langCode, data, actorId) {
    await this.requireCategory(id);
    try {
      const translation = await categoryRepository.updateTranslation(id, langCode, data);
      await auditService.log(actorId, 'CATEGORY_TRANSLATION_UPDATED', 'Category', id, {
        langCode,
        changedFields: Object.keys(data),
      });
      return translation;
    } catch (err) {
      if (err?.code === 'P2025') throw new NotFoundError('Category translation not found.');
      throw err;
    }
  }

  async removeTranslation(id, langCode, actorId) {
    await this.requireCategory(id);
    try {
      await categoryRepository.deleteTranslation(id, langCode);
      await auditService.log(actorId, 'CATEGORY_TRANSLATION_DELETED', 'Category', id, { langCode });
    } catch (err) {
      if (err?.code === 'P2025') throw new NotFoundError('Category translation not found.');
      throw err;
    }
  }

  async requireCategory(id) {
    const category = await categoryRepository.findById(id);
    if (!category) throw new NotFoundError('Category not found.');
    return category;
  }

  async requireActiveLanguages(codes) {
    await Promise.all(codes.map(code => this.requireActiveLanguage(code)));
  }

  async requireActiveTargetOptions(data, existing = {}) {
    const requested = [
      ['AGE_GROUP', data.targetAgeGroups, existing.targetAgeGroups ?? []],
      ['RELIGION', data.targetReligions, existing.targetReligions ?? []],
    ];
    for (const [type, codes, currentCodes] of requested) {
      if (!codes) continue;
      const newlySelected = codes.filter(code => !currentCodes.includes(code));
      const activeCodes = await categoryRepository.activeProfileOptionCodes(type, newlySelected);
      if (activeCodes.length !== newlySelected.length) {
        const field = type === 'AGE_GROUP' ? 'targetAgeGroups' : 'targetReligions';
        throw new ValidationError(`${field} must reference active profile options.`, [
          { field, message: 'Inactive or unknown options cannot be newly selected.' },
        ]);
      }
    }
  }

  async requireActiveLanguage(code) {
    if (!(await categoryRepository.isLanguageActive(code))) {
      throw new ValidationError('Language code must reference an active language.', [
        { field: 'langCode', message: `Unsupported or inactive language code: ${code}` },
      ]);
    }
  }
}

export default new CategoryService();
