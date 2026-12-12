import { describe, expect, it, vi, beforeEach } from 'vitest';
import systemTextService from '../../src/modules/system-text/system-text.service.js';
import systemTextRepository from '../../src/modules/system-text/system-text.repository.js';
import auditService from '../../src/modules/audit/audit.service.js';
import { AuthorizationError, ValidationError } from '../../src/utils/apiError.js';

vi.mock('../../src/modules/system-text/system-text.repository.js');
vi.mock('../../src/modules/audit/audit.service.js', () => ({
  default: {
    log: vi.fn().mockResolvedValue({}),
  },
}));

describe('SystemTextService', () => {
  const superAdmin = { id: 'admin-1', roles: ['SUPER_ADMIN'], translatorLanguages: [] };
  const translator = { id: 'trans-1', roles: ['TRANSLATOR'], translatorLanguages: ['am', 'om'] };
  const unauthorizedStaff = { id: 'staff-1', roles: ['ANALYST'], translatorLanguages: [] };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getForBot', () => {
    it('returns translations formatted into locale catalogs', async () => {
      systemTextRepository.findPublishedForBot.mockResolvedValue([
        { langCode: 'en', key: 'messages.start.welcome', value: 'Welcome' },
        { langCode: 'am', key: 'messages.start.welcome', value: 'እንኳን ደህና መጡ' },
      ]);

      const result = await systemTextService.getForBot();

      expect(result).toEqual({
        en: { 'messages.start.welcome': 'Welcome' },
        am: { 'messages.start.welcome': 'እንኳን ደህና መጡ' },
      });
    });

    it('includes English fallback when a specific language is requested', async () => {
      systemTextRepository.findPublishedForBot.mockImplementation(async lang => {
        if (lang === 'am') return [{ langCode: 'am', key: 'messages.buttons.learn', value: 'ተማር' }];
        if (lang === 'en') return [{ langCode: 'en', key: 'messages.buttons.learn', value: 'Learn' }];
        return [];
      });

      const result = await systemTextService.getForBot('am');

      expect(result).toEqual({
        en: { 'messages.buttons.learn': 'Learn' },
        am: { 'messages.buttons.learn': 'ተማር' },
      });
    });
  });

  describe('listAdmin', () => {
    it('allows super admin to list all translations', async () => {
      systemTextRepository.findPaginated.mockResolvedValue([
        [{ id: '1', langCode: 'am', key: 'test', value: 'val', status: 'PUBLISHED' }],
        1,
      ]);

      const result = await systemTextService.listAdmin({ page: 1, limit: 10 }, superAdmin);

      expect(result.translations).toHaveLength(1);
      expect(result.pagination.total).toBe(1);
      expect(systemTextRepository.findPaginated).toHaveBeenCalledWith(
        expect.objectContaining({ allowedLanguages: null })
      );
    });

    it('restricts translators to their assigned languages', async () => {
      systemTextRepository.findPaginated.mockResolvedValue([[], 0]);

      await systemTextService.listAdmin({ page: 1, limit: 10 }, translator);

      expect(systemTextRepository.findPaginated).toHaveBeenCalledWith(
        expect.objectContaining({ allowedLanguages: ['am', 'om'] })
      );
    });

    it('rejects translator trying to view unassigned language', async () => {
      await expect(
        systemTextService.listAdmin({ langCode: 'ti' }, translator)
      ).rejects.toThrow(AuthorizationError);
    });
  });

  describe('save', () => {
    beforeEach(() => {
      systemTextRepository.isLanguageActive.mockResolvedValue(true);
      systemTextRepository.upsert.mockImplementation(async data => ({
        id: 'new-id',
        ...data,
      }));
    });

    it('allows super admin to save and publish a translation', async () => {
      const res = await systemTextService.save(
        { langCode: 'am', key: 'messages.buttons.learn', value: 'ተማር', status: 'PUBLISHED' },
        superAdmin
      );

      expect(res.status).toBe('PUBLISHED');
      expect(systemTextRepository.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          langCode: 'am',
          key: 'messages.buttons.learn',
          value: 'ተማር',
          status: 'PUBLISHED',
        })
      );
      expect(auditService.log).toHaveBeenCalled();
    });

    it('forces translator to save as UNPUBLISHED draft', async () => {
      const res = await systemTextService.save(
        { langCode: 'am', key: 'messages.buttons.learn', value: 'ተማር', status: 'PUBLISHED' },
        translator
      );

      expect(res.status).toBe('UNPUBLISHED');
      expect(systemTextRepository.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'UNPUBLISHED',
        })
      );
    });

    it('rejects translator saving for unassigned language', async () => {
      await expect(
        systemTextService.save(
          { langCode: 'ti', key: 'messages.buttons.learn', value: 'ተማር' },
          translator
        )
      ).rejects.toThrow(AuthorizationError);
    });

    it('rejects saving for inactive language', async () => {
      systemTextRepository.isLanguageActive.mockResolvedValue(false);

      await expect(
        systemTextService.save(
          { langCode: 'xx', key: 'messages.buttons.learn', value: 'test' },
          superAdmin
        )
      ).rejects.toThrow(ValidationError);
    });
  });

  describe('updateStatus', () => {
    it('allows super admin to update status', async () => {
      systemTextRepository.findById.mockResolvedValue({
        id: '1',
        langCode: 'am',
        key: 'test',
        status: 'UNPUBLISHED',
      });
      systemTextRepository.update.mockResolvedValue({
        id: '1',
        langCode: 'am',
        key: 'test',
        status: 'PUBLISHED',
      });

      const res = await systemTextService.updateStatus('1', 'PUBLISHED', superAdmin);
      expect(res.status).toBe('PUBLISHED');
      expect(auditService.log).toHaveBeenCalled();
    });

    it('rejects translators from publishing', async () => {
      await expect(
        systemTextService.updateStatus('1', 'PUBLISHED', translator)
      ).rejects.toThrow(AuthorizationError);
    });
  });

  describe('remove', () => {
    it('prevents deletion of English reference texts', async () => {
      systemTextRepository.findById.mockResolvedValue({
        id: 'en-1',
        langCode: 'en',
        key: 'messages.start.welcome',
      });

      await expect(
        systemTextService.remove('en-1', superAdmin)
      ).rejects.toThrow(ValidationError);
    });

    it('allows super admin to delete non-English translations', async () => {
      systemTextRepository.findById.mockResolvedValue({
        id: 'am-1',
        langCode: 'am',
        key: 'messages.start.welcome',
      });
      systemTextRepository.delete.mockResolvedValue({});

      await systemTextService.remove('am-1', superAdmin);
      expect(systemTextRepository.delete).toHaveBeenCalledWith('am-1');
    });
  });
});
