import languageRepository from './language.repository.js';

export class LanguageService {
  async listAll() {
    return languageRepository.findAll();
  }

  async listActive() {
    return languageRepository.findActive();
  }
}

export default new LanguageService();
