import { NotFoundError, ValidationError } from '../../utils/apiError.js';
import auditService from '../audit/audit.service.js';
import repository from './app-download-setting.repository.js';

export class AppDownloadSettingService {
  async list() {
    return repository.findAll();
  }

  async getForLanguage(langCode, audienceGender) {
    const exact = await repository.findByLanguage(langCode, audienceGender);
    if (exact) return exact;
    if (audienceGender !== 'generic') {
      const generic = await repository.findByLanguage(langCode, 'generic');
      if (generic) return generic;
    }
    const fallback = await repository.findByLanguage('en', audienceGender);
    if (fallback) return fallback;
    if (audienceGender !== 'generic') {
      const genericFallback = await repository.findByLanguage('en', 'generic');
      if (genericFallback) return genericFallback;
    }
    throw new NotFoundError('App download copy is not configured.');
  }

  async update(langCode, audienceGender, data, actorId) {
    if (!(await repository.isLanguageActive(langCode))) {
      throw new ValidationError('Language code must reference an active language.', [
        { field: 'langCode', message: `Unsupported or inactive language code: ${langCode}` },
      ]);
    }
    const setting = await repository.upsert(langCode, audienceGender, data);
    await auditService.log(
      actorId,
      'APP_DOWNLOAD_COPY_UPDATED',
      'AppDownloadTranslation',
      `${langCode}:${audienceGender}`,
      {
        langCode,
        audienceGender,
      }
    );
    return setting;
  }
}

export default new AppDownloadSettingService();
