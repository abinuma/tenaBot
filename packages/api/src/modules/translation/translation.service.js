import {
  AuthorizationError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../utils/apiError.js';
import { parsePagination } from '../../utils/pagination.js';
import auditService from '../audit/audit.service.js';
import translationRepository from './translation.repository.js';

/**
 * Translation status transitions mirror the content workflow:
 *   DRAFT → UNDER_REVIEW (Translator submits for review)
 *   UNDER_REVIEW → APPROVED (Reviewer approves) or PUBLISHED (Super Admin publishes directly)
 *   UNDER_REVIEW → DRAFT (Reviewer returns with notes / REJECTED maps to DRAFT)
 *   APPROVED → PUBLISHED (Super Admin publishes)
 *   PUBLISHED ↔ UNPUBLISHED (Super Admin controls availability)
 */
const TRANSITIONS = Object.freeze({
  DRAFT: { UNDER_REVIEW: { roles: ['TRANSLATOR', 'SUPER_ADMIN'] } },
  UNDER_REVIEW: {
    APPROVED: { roles: ['HEALTH_REVIEWER', 'SUPER_ADMIN'] },
    REJECTED: { roles: ['HEALTH_REVIEWER', 'SUPER_ADMIN'], nextStatus: 'DRAFT' },
    PUBLISHED: { roles: ['SUPER_ADMIN'] },
  },
  APPROVED: { PUBLISHED: { roles: ['SUPER_ADMIN'] } },
  PUBLISHED: { UNPUBLISHED: { roles: ['SUPER_ADMIN'] } },
  UNPUBLISHED: { PUBLISHED: { roles: ['SUPER_ADMIN'] } },
});

export class TranslationService {
  async list(contentId, query) {
    await this.requireContent(contentId);
    const pagination = parsePagination(query);
    const [translations, total] = await translationRepository.findByContentId({
      contentId,
      ...pagination,
    });
    return {
      translations,
      pagination: { page: pagination.page, limit: pagination.limit, total },
    };
  }

  async get(contentId, langCode) {
    await this.requireContent(contentId);
    const translation = await translationRepository.findByContentAndLang(contentId, langCode);
    if (!translation) throw new NotFoundError('Translation not found.');
    return translation;
  }

  async create(contentId, data, staff) {
    await this.requireAssignedLanguage(staff, data.langCode);
    await this.requireContent(contentId);
    await this.requireActiveLanguage(data.langCode);

    const existing = await translationRepository.findByContentAndLang(contentId, data.langCode);
    if (existing) {
      throw new ConflictError(
        `A translation for language "${data.langCode}" already exists on this content.`
      );
    }

    const requiresContentReview = staff.roles.includes('CONTENT_MANAGER') || staff.roles.includes('SUPER_ADMIN');
    const translation = await translationRepository.create({ ...data, contentId }, requiresContentReview);
    await auditService.log(staff.id, 'TRANSLATION_CREATED', 'ContentTranslation', translation.id, {
      contentId,
      langCode: data.langCode,
    });
    return translation;
  }

  async update(contentId, langCode, data, staff) {
    await this.requireAssignedLanguage(staff, langCode);
    const translation = await this.requireTranslation(contentId, langCode);
    this.requireDraftForTranslator(translation, staff);
    const requiresContentReview = staff.roles.includes('CONTENT_MANAGER') || staff.roles.includes('SUPER_ADMIN');
    const updated = await translationRepository.update(translation.id, data, requiresContentReview);
    await auditService.log(staff.id, 'TRANSLATION_UPDATED', 'ContentTranslation', translation.id, {
      contentId,
      langCode,
      changedFields: Object.keys(data),
    });
    return updated;
  }

  async updateStatus(contentId, langCode, requestedStatus, staff) {
    await this.requireAssignedLanguage(staff, langCode);
    const translation = await this.requireTranslation(contentId, langCode);

    const transition = TRANSITIONS[translation.status]?.[requestedStatus];
    if (!transition) {
      throw new ValidationError(
        `Cannot transition translation from ${translation.status} to ${requestedStatus}.`
      );
    }
    if (!staff.roles.some(role => transition.roles.includes(role))) {
      throw new AuthorizationError('You do not have permission for this translation transition.');
    }

    const status = transition.nextStatus ?? requestedStatus;
    const updated = await translationRepository.update(translation.id, { status });
    await auditService.log(
      staff.id,
      'TRANSLATION_STATUS_CHANGED',
      'ContentTranslation',
      translation.id,
      { contentId, langCode, from: translation.status, requestedStatus, to: status }
    );
    return updated;
  }

  async remove(contentId, langCode, staff) {
    await this.requireAssignedLanguage(staff, langCode);
    const translation = await this.requireTranslation(contentId, langCode);
    this.requireDraftForTranslator(translation, staff);
    await translationRepository.delete(translation.id);
    await auditService.log(
      staff.id,
      'TRANSLATION_DELETED',
      'ContentTranslation',
      translation.id,
      { contentId, langCode }
    );
  }

  // ── helpers ────────────────────────────────────────────────────────────

  async requireContent(id) {
    if (!(await translationRepository.contentExists(id))) {
      throw new NotFoundError('Content not found.');
    }
  }

  async requireTranslation(contentId, langCode) {
    const translation = await translationRepository.findByContentAndLang(contentId, langCode);
    if (!translation) throw new NotFoundError('Translation not found.');
    return translation;
  }

  async requireActiveLanguage(code) {
    if (!(await translationRepository.isLanguageActive(code))) {
      throw new ValidationError('Language code must reference an active language.', [
        { field: 'langCode', message: `Unsupported or inactive language code: ${code}` },
      ]);
    }
  }

  async requireAssignedLanguage(staff, langCode) {
    if (!staff.roles.includes('TRANSLATOR') || staff.roles.includes('SUPER_ADMIN')) return;
    if (!staff.translatorLanguages.includes(langCode)) {
      throw new AuthorizationError('You are not assigned to work in this language.');
    }
    await this.requireActiveLanguage(langCode);
  }

  requireDraftForTranslator(translation, staff) {
    if (
      staff.roles.includes('TRANSLATOR') &&
      !staff.roles.includes('SUPER_ADMIN') &&
      translation.status !== 'DRAFT'
    ) {
      throw new ValidationError('Only draft translations can be edited by a translator.');
    }
  }
}

export default new TranslationService();
