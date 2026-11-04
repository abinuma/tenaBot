// All language-dependent static bot copy lives here. Add new locale catalogs and
// language-name labels to this file; category names and article content remain data-driven.
import { DEFAULT_LANGUAGE } from '../utils/constants.js';

export const staticTexts = {
  en: {
    languageNames: {
      en: 'English',
      am: 'Amharic',
      om: 'Afaan Oromo',
      ti: 'Tigrinya',
      sid: 'Sidaama',
      ktb: 'Kambaata',
      wal: 'Wolaita',
    },
    rootWelcome: {
      generic:
        'Welcome to TenaLink! Please provide your details below to get relevant information.',
      male: 'Welcome to TenaLink! Choose a topic below to get started. Please provide your details below to get relevant information.',
      female:
        'Welcome to TenaLink! Choose a topic below to get started. Please provide your details below to get relevant information.',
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
    messages: {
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
        prompt: 'Please select your language:',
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
        emptyTopic:
          'There is no published article in <b>{topic}</b> yet.\n\nPlease check back soon.',
        missingTranslationTitle: 'Content in {lang} is coming soon.',
        missingTranslationPrompt: 'Would you like to read it in {fallback} instead?',
        noTopicsAnywhere:
          'No health topics are available in any active language or profile right now.',
        profilePreferences: 'profile preferences',
        availabilityUnchecked:
          'I could not check topic availability in every language just now. Try changing your language or profile, or try again shortly.',
        noTopicsForProfile:
          'Topics are available in {language}, but none match your {details}. Update the listed details in My Profile to explore them.',
        noTopicsForProfileOtherLanguages:
          'Topics in {language} do not match your {details}. Topics matching your profile are available in {otherLanguages}; choose a language below or update My Profile.',
        noTopicsInLanguage:
          'No topics are available in {language}. Topics matching your profile are available in {otherLanguages}; choose a language below.',
        noTopicsForOtherProfiles:
          'Topics exist, but none match your current profile ({details}). Try changing those details in My Profile.',
        noContentInLanguage:
          '<b>{topic}</b> has no published content in {language}. It is available in {otherLanguages}; choose a language below.',
        noContentAnywhere:
          'No published content is available for <b>{topic}</b> in any active language right now.',
        unavailable: 'This article is no longer available.\n\nPlease open the topic again.',
        topicsMoved: 'The topics have moved. Opening the current list…',
        navigationMoved:
          'Your settings changed, so I moved to the nearest topic still available on this path.',
        navigationReturnedToRoots:
          'Your settings changed, and none of the topics on this path are available now. Showing the root topics.',
        oldTopicUnavailable:
          'This topic has no available child topics or article in {lang}. Would you like to explore {topic} below it?',
        oldTopicUnavailableNoDescendant:
          'There are no child topics or articles available in {lang} for your selected topic.',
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
        ideaPrompt:
          'Type your question or idea here. It will be sent to TenaLink staff for review. Please send one message (up to 4,096 characters).',
        ideaUnavailable:
          'This question or idea option is no longer available. Please open the topic again.',
        ideaSubmitted:
          'Thank you. Your question or idea about {topic} has been sent to TenaLink staff for review. 🙏',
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

      profile: {
        privateChatOnly: 'Please update your profile in a private chat with TenaLink.',
        summary:
          'Your profile:\nLanguage: {language}\nAge group: {age}\nGender: {gender}\nReligion: {religion}',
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
        unreachable:
          'Sorry, TenaLink cannot reach its service right now. Please try again in a moment. 🙏',
        rateLimit: 'You are going a little fast. Please wait a minute before trying again.',
        generic: 'Something went wrong on our side. Please try again.',
        networkConnection:
          'TenaLink could not connect to its service. Check your internet connection and try again. 🙏',
        networkTimeout:
          'The connection to TenaLink timed out. Check your internet connection and try again. 🙏',
        networkDns:
          'TenaLink’s service address could not be found. Check your internet connection and try again.',
        databaseUnavailable:
          'TenaLink’s database is unreachable right now. The service team should check the database connection (reference: {requestId}). Please try again shortly.',
        databaseAuthentication:
          'TenaLink could not authenticate with its database. The service team should check the database credentials (reference: {requestId}).',
        databaseTimeout: 'TenaLink’s database took too long to respond. Please try again shortly.',
        databaseFailure:
          'TenaLink could not complete a database request (reference: {requestId}). Please try again; if it continues, contact support.',
        serviceConfiguration:
          'TenaLink’s service configuration needs attention. Please contact support.',
        serviceFailure:
          'TenaLink encountered an unexpected service error (reference: {requestId}). Please try again; if it continues, contact support.',
        invalidResponse:
          'TenaLink’s service returned an unreadable response. Please try again shortly.',
      },
    },
  },
  am: {
    languageNames: {
      en: 'እንግሊዝኛ',
      am: 'አማርኛ',
      om: 'አፋን ኦሮሞ',
      ti: 'ትግርኛ',
      sid: 'ሲዳማ',
      ktb: 'ከምባታ',
      wal: 'ወላይታ',
    },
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
    messages: {
      buttons: {
        language: '🌐 ቋንቋ',
        learn: '📚 ተማር',
        question: '❓ ጥያቄ ይጠይቁ',
        assistance: '🆘 እገዳ ይጠይቁ',
        getApp: '📱 የሞባይል መተግበሪያ ያግኙ',
        profile: '👤 መገለጫዬ',
        devReset: '🧪 መገለጫን ዳግም አስጀምር',
        back: '⬅ ተመለስ',
        home: '🏠 ዋና ማውጫ',
        rootTopics: '🏠 ወደ ዋና ርዕሶች ይሂዱ',
        next: '➡️ ቀጣይ',
        more: '▶ ቪዲዮ ይመልከቱ',

        accept: 'ተረጋግጠሃለሁ — ቀጥል',
        cancel: 'ሰርዝ',
        skip: 'ዝለል',
      },

      start: {
        welcome: 'ወደ ቴናሊንክ በደህና መጡ። ይህ የጤና ትምህርት ቦት ነው። እባክዎ ቋንቋዎን ይምረጡ።',
        languageListUnavailable: 'የቋንቋ ዝርዝር አሁን ያልተገኘ ነው። እባክዎ በአንድ ሰዓት ውስጥ እንደገና ይሞክሩ። 🙏',
      },

      language: {
        prompt: 'እባክዎ ቋንቋዎን ይምረጡ፡',
        noneAvailable: 'አሁን ዝግጁ ቋንቋ የለም። እባክዎ በኋላ ይመልከቱ። 🙏',
        privateChatOnly: 'ቋንቋውን ከቴናሊንክ ጋር በተናጠል ውይይት ውስጥ ብቻ ማቀየር ይችላሉ።',
        chooseAvailable: 'እባክዎ ዝግጁ የሆነ ቋንቋ ይምረጡ።',
        setToast: 'ቋንቋው ተቀርሯል፦ {name}',
        changed: 'ቋንቋው ተቀይሯል፦ {name}።\n\nወደ ቴናሊንክ የጤና ትምህርት ቦት ቦታ እንኳን ያስገቡ።',
        fallbackName: 'እንግሊዝኛ',
      },

      content: {
        topicListTitle: '📚 የጤና ይዘቶች',
        topicListPrompt: 'በ{lang} ውስጥ የሚያኩቡትን ይዘት ይምረጡ፡',
        articleListPrompt: 'በ{lang} ውስጥ ይገኛል። ሐረስ ይምረጡ፡',
        articleListTitlePrefix: '📚 ',
        articlesHeading: 'ሐረሶች',
        emptyTopic: 'በ<b>{topic}</b> ውስጥ የተዘጋጀ ሐረስ ገና የለም።\n\nእባክዎ በቅትር ይመልከቱ።',
        missingTranslationTitle: 'በ{lang} ውስጥ ያለው ይዘት በቅርብ ይዘጋጃል።',
        missingTranslationPrompt: 'እንደምት በ{fallback} እንዲሆን ማንበብ ይፈልጋሉ?',
        noTopicsAnywhere: 'በማንኛውም ንቁ ቋንቋ ወይም መገለጫ ስር የጤና ርዕሶች አሁን የሉም።',
        profilePreferences: 'የመገለጫ ምርጫዎች',
        availabilityUnchecked:
          'በሁሉም ቋንቋዎች ያለውን ርዕስ አሁን ማረጋገጥ አልቻልኩም። ቋንቋዎን ወይም መገለጫዎን ይቀይሩ ወይም ቆይተው እንደገና ይሞክሩ።',
        noTopicsForProfile:
          'በ{language} ርዕሶች አሉ፣ ግን ከ{details} ጋር የሚዛመድ ርዕስ የለም። ይህን ምርጫ በ“መገለጫዬ” ይቀይሩ።',
        noTopicsForProfileOtherLanguages:
          'በ{language} ያሉት ርዕሶች ከ{details} ጋር አይዛመዱም። ከመገለጫዎ ጋር የሚዛመዱ ርዕሶች በ{otherLanguages} ይገኛሉ፤ ከታች ቋንቋ ይምረጡ ወይም መገለጫዎን ያሻሽሉ።',
        noTopicsInLanguage:
          'በ{language} ርዕሶች የሉም። ከመገለጫዎ ጋር የሚዛመዱ ርዕሶች በ{otherLanguages} ይገኛሉ፤ ከታች ቋንቋ ይምረጡ።',
        noTopicsForOtherProfiles:
          'ርዕሶች አሉ፣ ግን ከአሁኑ መገለጫዎ ({details}) ጋር የሚዛመዱ የሉም። በ“መገለጫዬ” ዝርዝሮችን ይቀይሩ።',
        noContentInLanguage:
          'በ{language} ለ<b>{topic}</b> የታተመ ይዘት የለም። በ{otherLanguages} ይገኛል፤ ከታች ቋንቋ ይምረጡ።',
        noContentAnywhere: 'በማንኛውም ንቁ ቋንቋ ለ<b>{topic}</b> የታተመ ይዘት አሁን የለም።',
        unavailable: 'ይህ ሐረስ ከዚህ በኋላ የለም።\n\nእባክዎ ይዘቱን እንደገና ይክፈቱ።',
        topicsMoved: 'ይዘቶቹ ተዛውረዋል። አሁን ያለውን ዝርዝር እየከፈትነው ነው…',
        navigationMoved: 'ቅንብሮችዎ ተቀይረዋል፤ በዚህ መንገድ ላይ አሁንም የሚገኘውን ቅርብ ርዕስ ከፍተናል።',
        navigationReturnedToRoots: 'ቅንብሮችዎ ተቀይረዋል፤ በዚህ መንገድ ላይ የሚገኝ ርዕስ የለም። ዋና ርዕሶችን እያሳየን ነው።',
        oldTopicUnavailable:
          'በ{lang} ውስጥ ለዚህ ርዕስ የሚገኝ ንዑስ ርዕስ ወይም ጽሑፍ የለም። ከዚህ በታች ወዳለው {topic} መሄድ ይፈልጋሉ?',
        oldTopicUnavailableNoDescendant: 'በ{lang} ውስጥ ከመረጡት ርዕስ በታች የሚገኝ ንዑስ ርዕስ ወይም ጽሑፍ የለም።',
      },

      menu: {
        title: 'ወደ ቴናሊንክ በደህና መጡ 👋',
        learn: '{label} — የጤና ይዘቶችን ይመልከቱ',
        language: '{label} — ቋንቋዎን ይቀይሩ',
        question: '{label} — የጤና ጥያቄ ይላኩ',
        assistance: '{label} — እገዳና የአደጋ መምሪያ ያግኙ',
        profile: '{label} — መገለጫዎን ይመልከቱ ወይም ያሻሽሉ',
      },

      question: {
        privateChatOnly: 'እባክዎ ጥያቄዎን ከቴናሊንክ ጋር በተናጠል ውይይት ውስጥ ይላኩ።',
        prompt: 'ጥያቄዎን ይተይቡ። ቴሌግራም በእያንዳንዱ መልእክት 4,096 ፊደሎች ድረስ ያስቀርቃል።',
        empty: 'እባክዎ ጥያቄ ይተይቡ፣ ወይም ለማቆም /cancel ይጠቀሙ።',
        tooLong: 'ጥያቄዎ በጣም ረዥም ነው። እባክዎ ከ4,096 ፊደሎች በታች ያድርጉ።',
        submitted: 'ጥያቄዎ ተልኳል። በቻለኝን በወቅት ምላሽ እንሰጣለን። 🙏',
        ideaPrompt: 'ጥያቄዎን ወይም ሀሳብዎን ይላኩ',
        ideaUnavailable: 'ይህ የጥያቄ ወይም የሀሳብ አማራጭ ከእንግዲህ አይገኝም። እባክዎ ርዕሱን እንደገና ይክፈቱ።',
        ideaSubmitted: 'እናመሰግናለን። ስለ {topic} የላኩት ጥያቄ ወይም ሀሳብ ለቴናሊንክ ሰራተኞች ለግምገማ ተልኳል። 🙏',
        cancelled: 'ጥያቄን ማስገባት ተሰርዟል።',
        requestCancelled: 'የአሁኑ ጥያቄ ተሰርዟል።',
      },

      assistance: {
        title: '🆘 እገዳና የአስቸኳር የጤና ጉዳኖች',
        nonUrgent: 'በአድራምነት የማይሆኑ የጤና ጥያቄዎችን ለመጠየቅ የቴናሊንክ ድጋፍ ቡድንን በ“{question}” ያግኙ።',
      },

      profile: {
        privateChatOnly: 'እባክዎ መገለጫዎን ከቴናሊንክ ጋር በተናጠል ውይይት ውስጥ ያሻሽሉ።',
        summary: 'መገለጫዎ፦\nቋንቋ፦ {language}\nየዕድሜ ክልል፦ {age}\nጾታ፦ {gender}\nሃይማኖት፦ {religion}',
        agePrompt: 'የዕድሜ ክልልዎን ይምረጡ፦',
        genderPrompt: 'ጾታዎን ይምረጡ፦',
        religionPrompt: 'ሃይማኖትዎን ይምረጡ፦',
        editPrompt: 'ማሻሻል የሚፈልጉትን የመገለጫ መረጃ ይምረጡ፦',
        optionsUnavailable: 'እነዚህ ምርጫዎች አሁን አይገኙም። እባክዎ በኋላ እንደገና ይሞክሩ።',
        unavailable: 'መገለጫዎን ማንበብ አልተቻለም። እባክዎ በትንሽ ቆይታ ይሞክሩ።',
        updated: 'መገለጫዎ ተሻሽሏል። እናመሰግናለን። 🙏',
        cancelled: 'የመገለጫ ማሻስያ ተሰርዟል።',
        reset: 'ምርጫዎ ተሰርዟል።',
        fields: { age: 'የዕድሜ ክልል', gender: 'ጾታ', religion: 'ሃይማኖት' },
        options: { gender: { male: 'ወንድ', female: 'ሴት' } },
      },

      errors: {
        unreachable: 'ስህተት፣ ቴናሊንክ አገልግሎቱን አሁን ማደረስ አይችልም። እባክዎ በአንድ ሰዓት ውስጥ እንደገና ይሞክሩ። 🙏',
        rateLimit: 'በፍጥነት እየሄዱ ነዎት። እባክዎ ከማሞክርክት በፊት አንድ ደቂቃ ይጠብቁ።',
        generic: 'በእዛሪ የሆነ ስህተት ተከስቷል። እባክዎ እንደገና ይሞክሩ።',
        networkConnection: 'ቴናሊንክ ከአገልግሎቱ ጋር መገናኘት አልቻለም። የኢንተርኔት ግንኙነትዎን ያረጋግጡና እንደገና ይሞክሩ። 🙏',
        networkTimeout: 'ከቴናሊንክ ጋር ያለው ግንኙነት ጊዜው አልፏል። የኢንተርኔት ግንኙነትዎን ያረጋግጡና እንደገና ይሞክሩ። 🙏',
        networkDns: 'የቴናሊንክ አገልግሎት አድራሻ ሊገኝ አልቻለም። የኢንተርኔት ግንኙነትዎን ያረጋግጡና እንደገና ይሞክሩ።',
        databaseUnavailable:
          'የቴናሊንክ ዳታቤዝ አሁን ሊደረስበት አልቻለም። የአገልግሎቱ ቡድን የዳታቤዝ ግንኙነቱን ማረጋገጥ አለበት (ማጣቀሻ፦ {requestId})። እባክዎ በትንሽ ቆይታ ይሞክሩ።',
        databaseAuthentication:
          'ቴናሊንክ ከዳታቤዙ ጋር ማረጋገጥ አልቻለም። የአገልግሎቱ ቡድን የዳታቤዝ ማስረጃዎችን ማረጋገጥ አለበት (ማጣቀሻ፦ {requestId})።',
        databaseTimeout: 'የቴናሊንክ ዳታቤዝ ለመመለስ ብዙ ጊዜ ወሰደ። እባክዎ በትንሽ ቆይታ ይሞክሩ።',
        databaseFailure:
          'ቴናሊንክ የዳታቤዝ ጥያቄን ማጠናቀቅ አልቻለም (ማጣቀሻ፦ {requestId})። እባክዎ እንደገና ይሞክሩ፤ ከቀጠለ ድጋፍን ያነጋግሩ።',
        serviceConfiguration: 'የቴናሊንክ አገልግሎት ቅንብር ማስተካከያ ይፈልጋል። እባክዎ ድጋፍን ያነጋግሩ።',
        serviceFailure:
          'በቴናሊንክ አገልግሎት ላይ ያልተጠበቀ ስህተት ተከስቷል (ማጣቀሻ፦ {requestId})። እባክዎ እንደገና ይሞክሩ፤ ከቀጠለ ድጋፍን ያነጋግሩ።',
        invalidResponse: 'የቴናሊንክ አገልግሎት ምላሹ ሊነበብ አልቻለም። እባክዎ በትንሽ ቆይታ ይሞክሩ።',
      },
    },
  },
};

export const locales = Object.freeze(
  Object.fromEntries(Object.entries(staticTexts).map(([code, copy]) => [code, copy.messages]))
);

function getAudienceCopy(langCode, gender, section) {
  const language = staticTexts[langCode] ?? staticTexts[DEFAULT_LANGUAGE];
  const audience = gender === 'male' || gender === 'female' ? gender : 'generic';
  return language[section][audience] ?? language[section].generic;
}

export function getLanguageOptionLabel(langCode, languageCode, fallbackName) {
  const language = staticTexts[langCode] ?? staticTexts[DEFAULT_LANGUAGE];
  return language.languageNames[languageCode] ?? fallbackName ?? languageCode;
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
