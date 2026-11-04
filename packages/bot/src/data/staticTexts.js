// Static, user-facing copy for the bot's root welcome and category actions.
// Keep language and audience variants together here so changing the configured default
// language or adding translations does not require changing handler logic.
import { DEFAULT_LANGUAGE } from '../utils/constants.js';

const staticTexts = {
  en: {
    rootWelcome: {
      generic: 'Welcome to TenaLink! Please provide your details below to get relevant information.',
      male: 'Welcome to TenaLink! Choose a topic below to get started. Please provide your details below to get relevant information.',
      female: 'Welcome to TenaLink! Choose a topic below to get started. Please provide your details below to get relevant information.',
    },
    appDownload: {
      generic: {
        buttonLabel: '📱 Get the Mobile App',
        prompt: 'Choose where to get the TenaLink mobile app:',
        appStoreLabel: 'App Store',
        playStoreLabel: 'Google Play',
      },
      male: {
        buttonLabel: '📱 Get the Mobile App',
        prompt: 'Choose where to get the TenaLink mobile app:',
        appStoreLabel: 'App Store',
        playStoreLabel: 'Google Play',
      },
      female: {
        buttonLabel: '📱 Get the Mobile App',
        prompt: 'Choose where to get the TenaLink mobile app:',
        appStoreLabel: 'App Store',
        playStoreLabel: 'Google Play',
      },
    },
    questionSubmission: {
      generic: { buttonLabel: '❓ Share a Question or Idea' },
      male: { buttonLabel: '❓ Share a Question or Idea' },
      female: { buttonLabel: '❓ Share a Question or Idea' },
    },
  },
  am: {
    rootWelcome: {
      generic: 'ወደ ቴናሊንክ በደህና መጡ! ለመጀመር ከታች ያለውን ርዕስ ይምረጡ። ተስማሚ መረጃ ለማግኘት እባክዎ ዝርዝሮዎን ከታች ያስገቡ።',
      male: 'ወደ ቴናሊንክ በደህና መጡ! ለመጀመር ከታች ያለውን ርዕስ ይምረጡ። ተስማሚ መረጃ ለማግኘት እባክዎ ዝርዝሮን ከታች ያስገቡ።',
      female: 'ወደ ቴናሊንክ በደህና መጡ! ለመጀመር ከታች ያለውን ርዕስ ይምረጡ። ተስማሚ መረጃ ለማግኘት እባክዎ ዝርዝሮን ከታች ያስገቡ።',
    },
    appDownload: {
      generic: {
        buttonLabel: '📱 የሞባይል መተግበሪያ ያግኙ',
        prompt: 'የቴናሊንክ መተግበሪያን ለማግኘት የሚፈልጉትን መደብር ይምረጡ፦',
        appStoreLabel: 'App Store',
        playStoreLabel: 'Google Play',
      },
      male: {
        buttonLabel: '📱 የሞባይል መተግበሪያ ያግኙ',
        prompt: 'የቴናሊንክ መተግበሪያን ለማግኘት የሚፈልጉትን መደብር ይምረጡ፦',
        appStoreLabel: 'App Store',
        playStoreLabel: 'Google Play',
      },
      female: {
        buttonLabel: '📱 የሞባይል መተግበሪያ ያግኙ',
        prompt: 'የቴናሊንክ መተግበሪያን ለማግኘት የሚፈልጉትን መደብር ይምረጡ፦',
        appStoreLabel: 'App Store',
        playStoreLabel: 'Google Play',
      },
    },
    questionSubmission: {
      generic: { buttonLabel: '❓ ጥያቄ ወይም ሀሳብ ያጋሩ' },
      male: { buttonLabel: '❓ ጥያቄ ወይም ሀሳብ ያጋሩ' },
      female: { buttonLabel: '❓ ጥያቄ ወይም ሀሳብ ያጋሩ' },
    },
  },
};

function getAudienceCopy(langCode, gender, section) {
  const language = staticTexts[langCode] ?? staticTexts[DEFAULT_LANGUAGE];
  const audience = gender === 'male' || gender === 'female' ? gender : 'generic';
  return language[section][audience] ?? language[section].generic;
}

export function getRootWelcomeText(langCode, gender) {
  const language = staticTexts[langCode] ?? staticTexts[DEFAULT_LANGUAGE];
  const welcome = language.rootWelcome;
  return welcome[gender] || welcome.generic;
}

export function getAppDownloadText(langCode, gender) {
  return getAudienceCopy(langCode, gender, 'appDownload');
}

export function getQuestionSubmissionText(langCode, gender) {
  return getAudienceCopy(langCode, gender, 'questionSubmission');
}

export default staticTexts;
