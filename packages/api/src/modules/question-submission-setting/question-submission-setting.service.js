import { NotFoundError, ValidationError } from '../../utils/apiError.js';
import auditService from '../audit/audit.service.js';
import repository from './question-submission-setting.repository.js';

export class QuestionSubmissionSettingService {
  async list() {
    return repository.findAll();
  }

  async getForLanguage(langCode) {
    const setting = await repository.findByLanguage(langCode);
    if (setting) return setting;
    const fallback = await repository.findByLanguage('en');
    if (fallback) return fallback;
    throw new NotFoundError('Question/idea submission copy is not configured.');
  }

  async update(langCode, data, actorId) {
    if (!(await repository.isLanguageActive(langCode))) {
      throw new ValidationError('Language code must reference an active language.', [
        { field: 'langCode', message: `Unsupported or inactive language code: ${langCode}` },
      ]);
    }
    const setting = await repository.upsert(langCode, data);
    await auditService.log(
      actorId,
      'QUESTION_SUBMISSION_COPY_UPDATED',
      'QuestionSubmissionTranslation',
      langCode,
      { langCode }
    );
    return setting;
  }
}

export default new QuestionSubmissionSettingService();
