import {
  AuthorizationError,
  NotFoundError,
  ValidationError,
} from '../../utils/apiError.js';
import { parsePagination } from '../../utils/pagination.js';
import auditService from '../audit/audit.service.js';
import systemTextRepository from './system-text.repository.js';

let botCatalogCache = null;
let botCatalogCacheTime = 0;
const BOT_CACHE_TTL_MS = 60 * 1000;

export class SystemTextService {
  invalidateCache() {
    botCatalogCache = null;
    botCatalogCacheTime = 0;
  }

  async getForBot(langCode) {
    const isGlobal = !langCode;
    const now = Date.now();

    if (isGlobal && botCatalogCache && now - botCatalogCacheTime < BOT_CACHE_TTL_MS) {
      return botCatalogCache;
    }

    // If a specific language is requested and it's not English, fetch both that language and English for fallback
    let rows;
    if (langCode && langCode !== 'en') {
      const [langRows, enRows] = await Promise.all([
        systemTextRepository.findPublishedForBot(langCode),
        systemTextRepository.findPublishedForBot('en'),
      ]);
      rows = [...enRows, ...langRows];
    } else {
      rows = await systemTextRepository.findPublishedForBot(langCode);
    }

    const catalog = {};
    for (const row of rows) {
      if (!catalog[row.langCode]) catalog[row.langCode] = {};
      catalog[row.langCode][row.key] = row.value;
    }

    if (isGlobal) {
      botCatalogCache = catalog;
      botCatalogCacheTime = now;
    }

    return catalog;
  }

  async listAdmin(query, staff) {
    const isRestrictedTranslator =
      staff.roles.includes('TRANSLATOR') &&
      !staff.roles.includes('SUPER_ADMIN') &&
      !staff.roles.includes('CONTENT_MANAGER');

    const allowedLanguages = isRestrictedTranslator ? (staff.translatorLanguages || []) : null;

    if (query.langCode && isRestrictedTranslator && !allowedLanguages.includes(query.langCode)) {
      throw new AuthorizationError('You are not assigned to manage translations for this language.');
    }

    const pagination = parsePagination(query);
    const [translations, total] = await systemTextRepository.findPaginated({
      langCode: query.langCode,
      search: query.search?.trim(),
      status: query.status,
      page: pagination.page,
      limit: pagination.limit,
      allowedLanguages,
    });

    return {
      translations,
      pagination: { page: pagination.page, limit: pagination.limit, total },
    };
  }

  async getKeysAndStats(staff) {
    const [allKeys, stats, englishRows] = await Promise.all([
      systemTextRepository.findDistinctKeys(),
      systemTextRepository.getLanguageStats(),
      systemTextRepository.findPublishedForBot('en'),
    ]);

    const englishMap = Object.fromEntries(englishRows.map(r => [r.key, r.value]));

    // Aggregate stats per language: { [langCode]: { total, published, unpublished } }
    const languageStats = {};
    for (const stat of stats) {
      const { langCode, status, _count } = stat;
      if (!languageStats[langCode]) {
        languageStats[langCode] = { total: 0, published: 0, unpublished: 0 };
      }
      languageStats[langCode].total += _count._all;
      if (status === 'PUBLISHED') languageStats[langCode].published += _count._all;
      if (status === 'UNPUBLISHED') languageStats[langCode].unpublished += _count._all;
    }

    return {
      keys: allKeys,
      englishReference: englishMap,
      languageStats,
      totalKeys: allKeys.length,
    };
  }

  async save({ langCode, key, value, status }, staff) {
    await this.requireActiveLanguage(langCode);
    await this.requireAssignedLanguage(staff, langCode);

    const isManagerOrAdmin =
      staff.roles.includes('SUPER_ADMIN') || staff.roles.includes('CONTENT_MANAGER');

    // Translators can only create/update as UNPUBLISHED
    let effectiveStatus = status || 'PUBLISHED';
    if (!isManagerOrAdmin) {
      effectiveStatus = 'UNPUBLISHED';
    }

    const record = await systemTextRepository.upsert({
      langCode,
      key: key.trim(),
      value: value.trim(),
      status: effectiveStatus,
    });

    await auditService.log(
      staff.id,
      'SYSTEM_TEXT_TRANSLATION_SAVED',
      'SystemTextTranslation',
      record.id,
      {
        langCode,
        key: record.key,
        status: record.status,
      }
    );

    this.invalidateCache();
    return record;
  }

  async saveBatch(langCode, items, staff) {
    await this.requireActiveLanguage(langCode);
    await this.requireAssignedLanguage(staff, langCode);

    const isManagerOrAdmin =
      staff.roles.includes('SUPER_ADMIN') || staff.roles.includes('CONTENT_MANAGER');

    const results = [];
    for (const item of items) {
      if (!item.key || typeof item.value !== 'string') continue;
      const status = isManagerOrAdmin ? (item.status || 'PUBLISHED') : 'UNPUBLISHED';
      const record = await systemTextRepository.upsert({
        langCode,
        key: item.key.trim(),
        value: item.value.trim(),
        status,
      });
      results.push(record);
    }

    await auditService.log(
      staff.id,
      'SYSTEM_TEXT_TRANSLATION_BATCH_SAVED',
      'SystemTextTranslation',
      langCode,
      {
        langCode,
        count: results.length,
      }
    );

    this.invalidateCache();
    return results;
  }

  async updateStatus(id, requestedStatus, staff) {
    const isManagerOrAdmin =
      staff.roles.includes('SUPER_ADMIN') || staff.roles.includes('CONTENT_MANAGER');

    if (!isManagerOrAdmin) {
      throw new AuthorizationError('Only Content Managers and Super Admins can publish or unpublish system texts.');
    }

    const existing = await systemTextRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('System text translation not found.');
    }

    const updated = await systemTextRepository.update(id, { status: requestedStatus });

    await auditService.log(
      staff.id,
      'SYSTEM_TEXT_TRANSLATION_STATUS_CHANGED',
      'SystemTextTranslation',
      id,
      {
        langCode: existing.langCode,
        key: existing.key,
        from: existing.status,
        to: requestedStatus,
      }
    );

    this.invalidateCache();
    return updated;
  }

  async remove(id, staff) {
    const isManagerOrAdmin =
      staff.roles.includes('SUPER_ADMIN') || staff.roles.includes('CONTENT_MANAGER');

    if (!isManagerOrAdmin) {
      throw new AuthorizationError('Only Content Managers and Super Admins can delete system texts.');
    }

    const existing = await systemTextRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('System text translation not found.');
    }

    if (existing.langCode === 'en') {
      throw new ValidationError('English reference system texts cannot be deleted.');
    }

    await systemTextRepository.delete(id);

    await auditService.log(
      staff.id,
      'SYSTEM_TEXT_TRANSLATION_DELETED',
      'SystemTextTranslation',
      id,
      {
        langCode: existing.langCode,
        key: existing.key,
      }
    );

    this.invalidateCache();
  }

  // ── helpers ────────────────────────────────────────────────────────────

  async requireActiveLanguage(code) {
    const isActive = await systemTextRepository.isLanguageActive(code);
    if (!isActive) {
      throw new ValidationError('Language code must reference an active language.', [
        { field: 'langCode', message: `Unsupported or inactive language code: ${code}` },
      ]);
    }
  }

  async requireAssignedLanguage(staff, langCode) {
    if (staff.roles.includes('SUPER_ADMIN') || staff.roles.includes('CONTENT_MANAGER')) return;
    if (staff.roles.includes('TRANSLATOR')) {
      const allowed = staff.translatorLanguages || [];
      if (!allowed.includes(langCode)) {
        throw new AuthorizationError('You are not assigned to work in this language.');
      }
      return;
    }
    throw new AuthorizationError('You do not have permission to edit system text translations.');
  }
}

export default new SystemTextService();
