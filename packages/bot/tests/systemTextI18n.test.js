import { describe, expect, it, beforeEach } from 'vitest';
import {
  t,
  hasTranslation,
  buttonPattern,
  loadSystemTexts,
  refreshSystemTexts,
  getRootWelcomeText,
  getLanguageOptionLabel,
  getAppDownloadText,
  getQuestionSubmissionText,
} from '../src/i18n/index.js';
import { describeApiError } from '../src/middleware/errorHandler.js';
import { ApiClientError } from '../src/apiClient.js';

describe('Database-driven System Text Translation System', () => {
  beforeEach(() => {
    // Populate sample database translations
    loadSystemTexts({
      en: {
        'messages.buttons.learn': '📚 Learn',
        'messages.buttons.language': '🌐 Language',
        'messages.start.welcome': 'Welcome to TenaLink',
        'messages.errors.networkConnection': 'No internet connection',
        'messages.errors.generic': 'An error occurred',
        'languageNames.am': 'Amharic',
        'rootWelcome.generic': 'Welcome to TenaLink general',
        'rootWelcome.male': 'Welcome to TenaLink male',
        'appDownload.generic.buttonLabel': 'Get App',
        'questionSubmission.generic.buttonLabel': 'Share Question',
      },
      am: {
        'messages.buttons.learn': '📚 ተማር',
        'messages.buttons.language': '🌐 ቋንቋ',
        'messages.start.welcome': 'ወደ ጤናሊንክ በደህና መጡ',
        'messages.errors.networkConnection': 'የበይነመረብ ግንኙነት የለም',
        'languageNames.am': 'አማርኛ',
        'rootWelcome.generic': 'ወደ ጤናሊንክ በደህና መጡ አጠቃላይ',
      },
    });
  });

  describe('Language Fallback', () => {
    it('returns the translation in the selected language when available', () => {
      expect(t('am', 'buttons.learn')).toBe('📚 ተማር');
      expect(t('am', 'messages.start.welcome')).toBe('ወደ ጤናሊንክ በደህና መጡ');
    });

    it('falls back to the English database translation when the requested language is missing the key', () => {
      // am does not have rootWelcome.male in loaded translations
      expect(t('am', 'rootWelcome.male')).toBe('Welcome to TenaLink male');
    });

    it('falls back to the hardcoded emergency English fallback when neither language has it in database', () => {
      // Key only exists in emergency fallback
      expect(t('om', 'errors.rateLimit')).toContain('sending requests too quickly');
    });

    it('returns the key name as a last resort if not defined anywhere', () => {
      expect(t('en', 'completely.unknown.key')).toBe('completely.unknown.key');
    });

    it('interpolates parameters correctly in translations', () => {
      loadSystemTexts({
        en: { 'test.greet': 'Hello, {name}!' },
      });
      expect(t('en', 'test.greet', { name: 'Abebe' })).toBe('Hello, Abebe!');
    });
  });

  describe('Error Messages In User Language (Zero Extra Requests)', () => {
    it('describes network connection error in Amharic synchronously from memory', () => {
      const err = new ApiClientError('Fail', { code: 'NETWORK_CONNECTION_ERROR' });
      const msg = describeApiError(err, 'am');
      expect(msg).toBe('የበይነመረብ ግንኙነት የለም');
    });

    it('describes timeout error in Amharic falling back to English when am timeout key is missing', () => {
      const err = new ApiClientError('Timeout', { code: 'NETWORK_TIMEOUT' });
      const msg = describeApiError(err, 'am');
      expect(msg).toContain('timed out');
    });

    it('describes generic error in user language', () => {
      const err = new Error('Random crash');
      const msg = describeApiError(err, 'en');
      expect(msg).toBe('An error occurred');
    });
  });

  describe('Dynamic Button Pattern', () => {
    it('matches button labels in all supported languages', () => {
      const pattern = buttonPattern('buttons.learn');
      expect(pattern.test('📚 Learn')).toBe(true);
      expect(pattern.test('📚 ተማር')).toBe(true);
      expect(pattern.test('Random text')).toBe(false);
    });

    it('updates dynamically when new language translations are loaded', () => {
      const pattern = buttonPattern('buttons.learn');
      expect(pattern.test('Baradhu')).toBe(false);

      // Load Afaan Oromo translation dynamically
      loadSystemTexts({
        om: { 'messages.buttons.learn': 'Baradhu' },
      });

      expect(pattern.test('Baradhu')).toBe(true);
      expect(pattern.test('📚 Learn')).toBe(true);
    });
  });

  describe('API Refresh', () => {
    it('fetches published texts from apiClient and updates the store', async () => {
      const mockApiClient = {
        listSystemTexts: async () => ({
          ti: {
            'messages.buttons.learn': 'ተማሃር',
          },
        }),
      };

      const success = await refreshSystemTexts(mockApiClient);
      expect(success).toBe(true);
      expect(t('ti', 'buttons.learn')).toBe('ተማሃር');
      expect(hasTranslation('ti', 'buttons.learn')).toBe(true);
    });
  });

  describe('Helper Functions', () => {
    it('getLanguageOptionLabel returns localized name', () => {
      expect(getLanguageOptionLabel('am', 'am')).toBe('አማርኛ');
      expect(getLanguageOptionLabel('en', 'am')).toBe('Amharic');
    });

    it('getRootWelcomeText respects gender', () => {
      expect(getRootWelcomeText('en', 'male')).toBe('Welcome to TenaLink male');
      expect(getRootWelcomeText('en', 'generic')).toBe('Welcome to TenaLink general');
    });

    it('getAppDownloadText returns labels structure', () => {
      const copy = getAppDownloadText('en', 'generic');
      expect(copy.buttonLabel).toBe('Get App');
    });

    it('getQuestionSubmissionText returns buttonLabel', () => {
      const copy = getQuestionSubmissionText('en', 'generic');
      expect(copy.buttonLabel).toBe('Share Question');
    });
  });
});
