import languageRepository from './language.repository.js';

export class LanguageService {
  async listActive() {
    return languageRepository.findActive();
  }
}

export default new LanguageService();
