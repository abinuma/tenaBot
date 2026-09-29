import { ConflictError, NotFoundError } from '../../utils/apiError.js';
import auditService from '../audit/audit.service.js';
import languageRepository from './language.repository.js';

export class LanguageService {
  async listAll() { return languageRepository.findAll(); }
  async listActive() { return languageRepository.findActive(); }

  async create(data, actorId) {
    try {
      const language = await languageRepository.create(data);
      await auditService.log(actorId, 'LANGUAGE_CREATED', 'Language', language.code, { name: language.name });
      return language;
    } catch (error) {
      if (error?.code === 'P2002') throw new ConflictError('A language with this code already exists.');
      throw error;
    }
  }

  async update(code, data, actorId) {
    const existing = await languageRepository.findByCode(code);
    if (!existing) throw new NotFoundError('Language not found.');
    if (data.isActive === false && existing.isActive && await languageRepository.countActive() <= 1) {
      throw new ConflictError('At least one language must remain active.');
    }
    try {
      const language = await languageRepository.update(code, data);
      await auditService.log(actorId, 'LANGUAGE_UPDATED', 'Language', language.code, { previousCode: code, changedFields: Object.keys(data) });
      return language;
    } catch (error) {
      if (error?.code === 'P2002') throw new ConflictError('A language with this code already exists.');
      throw error;
    }
  }

  async remove(code, actorId) {
    const language = await languageRepository.findByCode(code);
    if (!language) throw new NotFoundError('Language not found.');
    if (language.isActive && await languageRepository.countActive() <= 1) {
      throw new ConflictError('At least one language must remain active.');
    }
    if (await languageRepository.usage(code)) {
      throw new ConflictError('This language is in use. Deactivate it to preserve existing user and content data.');
    }
    try {
      await languageRepository.delete(code);
      await auditService.log(actorId, 'LANGUAGE_DELETED', 'Language', code, { name: language.name });
    } catch (error) {
      if (error?.code === 'P2003') throw new ConflictError('This language is in use. Deactivate it to preserve existing data.');
      throw error;
    }
  }
}

export default new LanguageService();
