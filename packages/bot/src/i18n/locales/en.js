/**
 * English is the source of truth: every key must exist here, and every other locale is
 * expected to mirror this shape (enforced by tests/i18n.test.js).
 *
 * Only fixed bot UI text belongs here. Health articles and topic names are database
 * driven (ContentTranslation / CategoryTranslation) and are never added to this file.
 *
 * Placeholders use `{name}` and are interpolated by `t()`. HTML in these strings is
 * intentional: the bot sends messages with `parse_mode: 'HTML'`, so any value
 * interpolated into one must be escaped by the caller.
 */
export default {
  buttons: {
    // Reply keyboard. These labels are also the text Telegram sends back when tapped,
    // so they are matched locale-agnostically through `buttonPattern()`.
    language: '🌐 Language / ቋንቋ',
    learn: '📚 Learn',
    question: '❓ Ask a Question',
    assistance: '🆘 Request Help',
    getApp: '📱 Get the Mobile App',
    profile: '👤 My Profile',
    devReset: '🧪 Reset Profile / Start Fresh',
    back: '⬅ Back',
    home: '🏠 Main Menu',
    rootTopics: '🏠 Go to main topics',
    next: '➡️ Next',
    more: '▶ Watch Video',

    // Inline keyboard actions.
    accept: 'I understand — continue',
    cancel: 'Cancel',
    skip: 'Skip',
  },

  start: {
    welcome: 'Welcome to TenaLink, your Health Education Bot. Please choose your language.',
    languageListUnavailable:
      'The language list is unavailable right now. Please try again in a moment. 🙏',
  },

  language: {
    prompt: 'Please select your language:\nእባክዎ ቋንቋዎን ይምረጡ፡',
    noneAvailable: 'No languages are available right now. Please try again later. 🙏',
    privateChatOnly: 'Language can only be changed in a private chat.',
    chooseAvailable: 'Please choose an available language.',
    setToast: 'Language set to {name}',
    changed: 'Language changed to {name}.\n\nWelcome to TenaLink Health Education Bot.',
    // Rendered next to a ✅ on the "read in another language" button, and in the
    // matching prompt, so both name the fallback language in the reader's language.
    fallbackName: 'English',
  },

  content: {
    topicListTitle: '📚 Health Topics',
    topicListPrompt: 'Choose a topic to read in {lang}:',
    articleListPrompt: 'Available in {lang}. Select an article:',
    articleListTitlePrefix: '📚 ',
    articlesHeading: 'Articles',
    emptyTopic: 'There is no published article in <b>{topic}</b> yet.\n\nPlease check back soon.',
    missingTranslationTitle: 'Content in {lang} is coming soon.',
    missingTranslationPrompt: 'Would you like to read it in {fallback} instead?',
    noTopicsAnywhere: 'No health topics are available in any active language or profile right now.',
    profilePreferences: 'profile preferences',
    availabilityUnchecked: 'I could not check topic availability in every language just now. Try changing your language or profile, or try again shortly.',
    noTopicsForProfile: 'Topics are available in {language}, but none match your {details}. Update the listed details in My Profile to explore them.',
    noTopicsForProfileOtherLanguages: 'Topics in {language} do not match your {details}. Topics matching your profile are available in {otherLanguages}; choose a language below or update My Profile.',
    noTopicsInLanguage: 'No topics are available in {language}. Topics matching your profile are available in {otherLanguages}; choose a language below.',
    noTopicsForOtherProfiles: 'Topics exist, but none match your current profile ({details}). Try changing those details in My Profile.',
    noContentInLanguage: '<b>{topic}</b> has no published content in {language}. It is available in {otherLanguages}; choose a language below.',
    noContentAnywhere: 'No published content is available for <b>{topic}</b> in any active language right now.',
    unavailable: 'This article is no longer available.\n\nPlease open the topic again.',
    topicsMoved: 'The topics have moved. Opening the current list…',
    navigationMoved: 'Your settings changed, so I moved to the nearest topic still available on this path.',
    navigationReturnedToRoots: 'Your settings changed, and none of the topics on this path are available now. Showing the root topics.',
    oldTopicUnavailable: 'This topic has no available child topics or article in {lang}. Would you like to explore {topic} below it?',
    oldTopicUnavailableNoDescendant: 'There are no child topics or articles available in {lang} for your selected topic.',
  },

  menu: {
    title: 'Welcome to TenaLink 👋',
    // `{label}` is filled with the matching buttons.* value so a menu line can never
    // drift from the keyboard the user actually sees.
    learn: '{label} — browse health topics',
    language: '{label} — change your language',
    question: '{label} — send a health question',
    assistance: '{label} — get help and emergency guidance',
    profile: '{label} — view or edit your profile',
  },

  question: {
    privateChatOnly: 'Please send your question in a private chat with TenaLink.',
    prompt: 'Please type your question. Telegram allows up to 4,096 characters per message.',
    empty: 'Please type a question, or use /cancel to stop.',
    tooLong: 'Your question is too long. Please keep it under 4,096 characters.',
    submitted: "Your question has been submitted. We'll respond as soon as we can. 🙏",
    ideaPrompt: 'Type your question or idea here. It will be sent to TenaLink staff for review. Please send one message (up to 4,096 characters).',
    ideaUnavailable: 'This question or idea option is no longer available. Please open the topic again.',
    ideaSubmitted: 'Thank you. Your question or idea about {topic} has been sent to TenaLink staff for review. 🙏',
    cancelled: 'Question submission cancelled.',
    requestCancelled: 'The current request has been cancelled.',
  },

  assistance: {
    title: '🆘 Help and urgent health concerns',
    // `{question}` is filled with buttons.question so the sentence keeps naming the
    // button the user actually sees.
    nonUrgent:
      'For non-urgent health questions, use “{question}” to contact the TenaLink support team.',
  },

  appDownload: {
    prompt: 'Choose where to get the TenaLink mobile app:',
    appStore: 'App Store',
    playStore: 'Google Play',
  },

  profile: {
    privateChatOnly: 'Please update your profile in a private chat with TenaLink.',
    summary: 'Your profile:\nLanguage: {language}\nAge group: {age}\nGender: {gender}\nReligion: {religion}',
    agePrompt: 'Select your age group:',
    genderPrompt: 'Select your gender:',
    religionPrompt: 'Select your religion:',
    editPrompt: 'Choose a profile detail to update:',
    optionsUnavailable: 'These choices are unavailable right now. Please try again later.',
    unavailable: 'Your profile could not be loaded. Please try again in a moment.',
    updated: 'Your profile has been updated. Thank you. 🙏',
    cancelled: 'Profile update cancelled.',
    reset: 'Preference cleared.',
    fields: { age: 'Age group', gender: 'Gender', religion: 'Religion' },
    options: { gender: { male: 'Male', female: 'Female' } },
  },

  errors: {
    unreachable: 'Sorry, TenaLink cannot reach its service right now. Please try again in a moment. 🙏',
    rateLimit: 'You are going a little fast. Please wait a minute before trying again.',
    generic: 'Something went wrong on our side. Please try again.',
    networkConnection: 'TenaLink could not connect to its service. Check your internet connection and try again. 🙏',
    networkTimeout: 'The connection to TenaLink timed out. Check your internet connection and try again. 🙏',
    networkDns: 'TenaLink’s service address could not be found. Check your internet connection and try again.',
    databaseUnavailable: 'TenaLink’s database is unreachable right now. The service team should check the database connection (reference: {requestId}). Please try again shortly.',
    databaseAuthentication: 'TenaLink could not authenticate with its database. The service team should check the database credentials (reference: {requestId}).',
    databaseTimeout: 'TenaLink’s database took too long to respond. Please try again shortly.',
    databaseFailure: 'TenaLink could not complete a database request (reference: {requestId}). Please try again; if it continues, contact support.',
    serviceConfiguration: 'TenaLink’s service configuration needs attention. Please contact support.',
    serviceFailure: 'TenaLink encountered an unexpected service error (reference: {requestId}). Please try again; if it continues, contact support.',
    invalidResponse: 'TenaLink’s service returned an unreadable response. Please try again shortly.',
  },
};
