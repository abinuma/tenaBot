import { ConflictError, NotFoundError, ValidationError } from '../../utils/apiError.js';
import auditService from '../audit/audit.service.js';
import profileOptionRepository from './profile-option.repository.js';

export class ProfileOptionService {
  async list(type) {
    return profileOptionRepository.list(type);
  }

  async listActive(type, langCode) {
    return profileOptionRepository.listActive(type, langCode);
  }

  async create(type, data, actorId) {
    await this.requireActiveLanguages(data.translations);
    try {
      const option = await profileOptionRepository.create(type, data);
      await auditService.log(actorId, 'PROFILE_OPTION_CREATED', 'ProfileOption', option.id, { type, code: option.code });
      return option;
    } catch (error) {
      if (error?.code === 'P2002') throw new ConflictError('An option with this code already exists.');
      throw error;
    }
  }

  async update(type, id, data, actorId) {
    const existing = await this.requireOption(type, id);
    if (data.translations) await this.requireActiveLanguages(data.translations);
    if (data.code && data.code !== existing.code && await profileOptionRepository.usage(existing.type, existing.code)) {
      throw new ConflictError('This option is used by existing profiles. Deactivate it instead of changing its code.');
    }
    try {
      const option = await profileOptionRepository.update(type, id, data);
      await auditService.log(actorId, 'PROFILE_OPTION_UPDATED', 'ProfileOption', id, { type, changedFields: Object.keys(data) });
      return option;
    } catch (error) {
      if (error?.code === 'P2002') throw new ConflictError('An option with this code already exists.');
      throw error;
    }
  }

  async remove(type, id, actorId) {
    const option = await this.requireOption(type, id);
    if (await profileOptionRepository.usage(option.type, option.code)) {
      throw new ConflictError('This option is saved in user profiles. Deactivate it to preserve existing profile data.');
    }
    await profileOptionRepository.delete(id);
    await auditService.log(actorId, 'PROFILE_OPTION_DELETED', 'ProfileOption', id, { type, code: option.code });
  }

  async requireOption(type, id) {
    const option = await profileOptionRepository.findById(type, id);
    if (!option) throw new NotFoundError('Profile option not found.');
    return option;
  }

  async requireActiveLanguages(translations) {
    for (const { langCode } of translations) {
      if (!(await profileOptionRepository.isLanguageActive(langCode))) {
        throw new ValidationError('Translations must use active languages.', [
          { field: 'translations.langCode', message: `Unsupported or inactive language code: ${langCode}` },
        ]);
      }
    }
  }
}

export default new ProfileOptionService();
