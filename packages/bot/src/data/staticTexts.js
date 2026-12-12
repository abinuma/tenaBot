// Compatibility bridge. All static UI texts and button labels are now database-driven
// and managed via the API. This file delegates to the database-backed i18n system.

import {
  t,
  getLanguageOptionLabel,
  getRootWelcomeText,
  getAppDownloadText,
  getQuestionSubmissionText,
  locales,
} from '../i18n/index.js';

export {
  getLanguageOptionLabel,
  getRootWelcomeText,
  getAppDownloadText,
  getQuestionSubmissionText,
  locales,
};

export const staticTexts = new Proxy(
  {},
  {
    get(_target, langCode) {
      if (typeof langCode !== 'string') return undefined;
      return {
        messages: locales[langCode],
        languageNames: new Proxy(
          {},
          {
            get(_subTarget, targetCode) {
              return getLanguageOptionLabel(langCode, targetCode);
            },
          }
        ),
        rootWelcome: {
          generic: getRootWelcomeText(langCode, 'generic'),
          male: getRootWelcomeText(langCode, 'male'),
          female: getRootWelcomeText(langCode, 'female'),
        },
        appDownload: {
          generic: getAppDownloadText(langCode, 'generic'),
          male: getAppDownloadText(langCode, 'male'),
          female: getAppDownloadText(langCode, 'female'),
        },
        questionSubmission: {
          generic: getQuestionSubmissionText(langCode, 'generic'),
          male: getQuestionSubmissionText(langCode, 'male'),
          female: getQuestionSubmissionText(langCode, 'female'),
        },
      };
    },
  }
);

export default staticTexts;
