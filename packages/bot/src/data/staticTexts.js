// All language-dependent static bot copy lives here. Add new locale catalogs and
// language-name labels to this file; category names and article content remain data-driven.
import { DEFAULT_LANGUAGE } from "../utils/constants.js";

export const staticTexts = {
  en: {
    languageNames: {
      en: "English",
      am: "Amharic",
      om: "Afaan Oromo",
      ti: "Tigrinya",
      sid: "Sidaama",
      ktb: "Kambaata",
      wal: "Wolaita",
    },
    rootWelcome: {
      generic:
        "Welcome to TenaLink! Please provide your details below to get relevant information.",
      male: "Welcome to TenaLink! Choose a topic below to get started. Please provide your details below to get relevant information.",
      female:
        "Welcome to TenaLink! Choose a topic below to get started. Please provide your details below to get relevant information.",
    },
    appDownload: {
      generic: {
        buttonLabel: "Get App",
        prompt: "Choose where to get the TenaLink mobile app:",
        appStoreLabel: "App Store",
        playStoreLabel: "Google Play",
      },
      male: {
        buttonLabel: "Get App",
        prompt: "Choose where to get the TenaLink mobile app:",
        appStoreLabel: "App Store",
        playStoreLabel: "Google Play",
      },
      female: {
        buttonLabel: "Get App",
        prompt: "Choose where to get the TenaLink mobile app:",
        appStoreLabel: "App Store",
        playStoreLabel: "Google Play",
      },
    },
    questionSubmission: {
      generic: { buttonLabel: "Share a Question or Idea" },
      male: { buttonLabel: "Share a Question or Idea" },
      female: { buttonLabel: "Share a Question or Idea" },
    },
    messages: {
      buttons: {
        // Reply keyboard. These labels are also the text Telegram sends back when tapped,
        // so they are matched locale-agnostically through `buttonPattern()`.
        language: "🌐 Language",
        learn: "📚 Learn",
        question: "❓ Ask a Question",
        getApp: "📱 Get App",
        profile: "👤 My Profile",
        devReset: "Reset Profile / Start Fresh",
        back: "Back",
        home: "🏠 Main Menu",
        rootTopics: "Go to main topics",
        next: "Next",
        more: "Watch Video",

        // Inline keyboard actions.
        accept: "I understand — continue",
        cancel: "❌ Cancel",
        skip: "Skip",
      },

      start: {
        welcome: "Welcome to TenaLink, your Health Education Bot. Please choose your language.",
        languageListUnavailable:
          "The language list is unavailable right now. Please try again in a moment. 🙏",
      },

      language: {
        prompt: "Please select your language:",
        noneAvailable: "No languages are available right now. Please try again later. 🙏",
        privateChatOnly: "Language can only be changed in a private chat.",
        chooseAvailable: "Please choose an available language.",
        setToast: "Language set to {name}",
        changed: "Language changed to {name}.\n\nWelcome to TenaLink Health Education Bot.",
        // Used as the label on the "read in another language" button and in its prompt.
        fallbackName: "English",
      },

      content: {
        topicListTitle: "📚 Health Topics",
        topicListPrompt: "Choose a topic to read in {lang}:",
        articleListPrompt: "Available in {lang}. Select an article:",
        articleListTitlePrefix: "📚 ",
        articlesHeading: "Articles",
        emptyTopic:
          "There is no published article in <b>{topic}</b> yet.\n\nPlease check back soon.",
        missingTranslationTitle: "Content in {lang} is coming soon.",
        missingTranslationPrompt: "Would you like to read it in {fallback} instead?",
        noTopicsAnywhere:
          "No health topics are available in any active language or profile right now.",
        profilePreferences: "profile preferences",
        availabilityUnchecked:
          "I could not check topic availability in every language just now. Try changing your language or profile, or try again shortly.",
        noTopicsForProfile:
          "Topics are available in {language}, but none match your {details}. Update the listed details in My Profile to explore them.",
        noTopicsForProfileOtherLanguages:
          "Topics in {language} do not match your {details}. Topics matching your profile are available in {otherLanguages}; choose a language below or update My Profile.",
        noTopicsInLanguage:
          "No topics are available in {language}. Topics matching your profile are available in {otherLanguages}; choose a language below.",
        noTopicsForOtherProfiles:
          "Topics exist, but none match your current profile ({details}). Try changing those details in My Profile.",
        noContentInLanguage:
          "<b>{topic}</b> has no published content in {language}. It is available in {otherLanguages}; choose a language below.",
        noContentAnywhere:
          "No published content is available for \"<b>{topic}</b>\" in any active language right now.",
        unavailable: "This article is no longer available.\n\nPlease open the topic again.",
        topicsMoved: "The topics have moved. Opening the current list…",
        navigationMoved:
          "Your settings changed, so I moved to the nearest topic still available on this path.",
        navigationReturnedToRoots:
          "Your settings changed, and none of the topics on this path are available now. Showing the root topics.",
        oldTopicUnavailable:
          "This topic has no available child topics or article in {lang}. Would you like to explore {topic} below it?",
        oldTopicUnavailableNoDescendant:
          "There are no child topics or articles available in {lang} for your selected topic.",
      },

      menu: {
        title: "Welcome to TenaLink 👋",
        // `{label}` is filled with the matching buttons.* value so a menu line can never
        // drift from the keyboard the user actually sees.
        learn: "{label} — browse health topics",
        language: "{label} — change your language",
        question: "{label} — send a health question",
        profile: "{label} — view or edit your profile",
      },

      question: {
        privateChatOnly: "Please send your question in a private chat with TenaLink.",
        prompt: "Please type your question. Telegram allows up to 4,096 characters per message.",
        empty: "Please type a question, or use /cancel to stop.",
        tooLong: "Your question is too long. Please keep it under 4,096 characters.",
        submitted: "Your question has been submitted. We'll respond as soon as we can. 🙏",
        ideaPrompt:
          "Type your question or idea here. It will be sent to TenaLink staff for review. Please send one message (up to 4,096 characters).",
        ideaUnavailable:
          "This question or idea option is no longer available. Please open the topic again.",
        ideaSubmitted:
          "Thank you. Your question or idea about {topic} has been sent to TenaLink staff for review. 🙏",
        cancelled: "Question submission cancelled.",
        requestCancelled: "The current request has been cancelled.",
      },


      profile: {
        privateChatOnly: "Please update your profile in a private chat with TenaLink.",
        summary:
          "Your profile:\nLanguage: {language}\nAge group: {age}\nGender: {gender}\nReligion: {religion}",
        agePrompt: "Select your age group",
        genderPrompt: "Select your gender",
        religionPrompt: "Select your religion",
        editPrompt: "Choose a profile detail to update",
        optionsUnavailable: "These choices are unavailable right now. Please try again later.",
        unavailable: "Your profile could not be loaded. Please try again in a moment.",
        saved: "Your details have been saved. Thank you. 🙏",
        updated: "Your profile has been updated. Thank you. 🙏",
        cancelled: "Profile update cancelled.",
        reset: "Preference cleared.",
        fields: { age: "Age group", gender: "Gender", religion: "Religion" },
        options: { gender: { male: "Male", female: "Female" } },
      },

      errors: {
        unreachable: "We cannot reach the service right now. Please try again in a moment. 🙏",
        rateLimit:
          "You are sending requests a little too fast. Please wait a moment before trying again.",
        generic: "Something went wrong while processing your request. Please try again later. 🙏",
        networkConnection:
          "We could not connect to the service. Please check your internet connection and try again. 🙏",
        networkTimeout:
          "The connection took too long to respond. Please check your internet connection and try again. 🙏",
        networkDns:
          "We could not connect to the service. Please check your internet connection and try again.",
        databaseUnavailable:
          "A temporary service problem occurred. Please try again shortly. 🙏 (Reference: {requestId})",
        databaseAuthentication:
          "A temporary service problem occurred. Please try again shortly. 🙏 (Reference: {requestId})",
        databaseTimeout: "The service took too long to respond. Please try again shortly. 🙏",
        databaseFailure:
          "A temporary service problem occurred. Please try again shortly. 🙏 (Reference: {requestId})",
        serviceConfiguration: "A temporary service problem occurred. Please try again shortly. 🙏",
        serviceFailure:
          "Something went wrong while processing your request. Please try again later. 🙏 (Reference: {requestId})",
        invalidResponse: "A temporary service problem occurred. Please try again in a moment. 🙏",
        invalidInput: "The information entered is not valid. Please check and try again.",
      },
    },
  },

  am: {
    languageNames: {
      en: "እንግሊዝኛ",
      am: "አማርኛ",
      om: "አፋን ኦሮሞ",
      ti: "ትግርኛ",
      sid: "ሲዳማ",
      ktb: "ከምባታ",
      wal: "ወላይታ",
    },
    rootWelcome: {
      generic: "እንኳን ወደ ጤናሊንክ በደህና መጡ! ለመጀመር ከታች ያለውን ርዕስ ይምረጡ። ተስማሚ መረጃ ለማግኘት እባክዎ ዝርዝሮዎን ከታች ያስገቡ።",
      male: "እንኳን ወደ ጤናሊንክ በደህና መጡ! ለመጀመር ከታች ያለውን ርዕስ ይምረጡ። ተስማሚ መረጃ ለማግኘት እባክዎ ዝርዝሮን ከታች ያስገቡ።",
      female: "እንኳን ወደ ጤናሊንክ በደህና መጡ! ለመጀመር ከታች ያለውን ርዕስ ይምረጡ። ተስማሚ መረጃ ለማግኘት እባክዎ ዝርዝሮን ከታች ያስገቡ።",
    },
    appDownload: {
      generic: {
        buttonLabel: "የሞባይል መተግበሪያ ያግኙ",
        prompt: "የጤናሊንክ መተግበሪያን ለማግኘት የሚፈልጉትን መደብር ይምረጡ",
        appStoreLabel: "App Store",
        playStoreLabel: "Google Play",
      },
      male: {
        buttonLabel: "የሞባይል መተግበሪያ ያግኙ",
        prompt: "የጤናሊንክ መተግበሪያን ለማግኘት የሚፈልጉትን መደብር ይምረጡ",
        appStoreLabel: "App Store",
        playStoreLabel: "Google Play",
      },
      female: {
        buttonLabel: "የሞባይል መተግበሪያ ያግኙ",
        prompt: "የጤናሊንክ መተግበሪያን ለማግኘት የሚፈልጉትን መደብር ይምረጡ",
        appStoreLabel: "App Store",
        playStoreLabel: "Google Play",
      },
    },
    questionSubmission: {
      generic: { buttonLabel: "ጥያቄ ወይም ሀሳብ ያጋሩ" },
      male: { buttonLabel: "ጥያቄ ወይም ሀሳብ ያጋሩ" },
      female: { buttonLabel: "ጥያቄ ወይም ሀሳብ ያጋሩ" },
    },
    messages: {
      buttons: {
        language: "🌐 ቋንቋ",
        learn: "📚 ተማር",
        question: "❓ ጥያቄ ይጠይቁ",
        getApp: "📱 የሞባይል መተግበሪያ ያግኙ",
        profile: "👤 መገለጫዬ",
        devReset: "መገለጫን ዳግም አስጀምር",
        back: "ተመለስ",
        home: "🏠 ዋና ማውጫ",
        rootTopics: "ወደ ዋና ርዕሶች ይሂዱ",
        next: "ቀጣይ",
        more: "ቪዲዮ ይመልከቱ",
        accept: "ተረጋግጠሃለሁ — ቀጥል",
        cancel: "❌ ሰርዝ",
        skip: "ዝለል",
      },

      start: {
        welcome: "እንኳን ወደ ጤናሊንክ በደህና መጡ። ይህ የጤና ትምህርት ቦት ነው።  ኢትዮጲያዊ ባህልን የጠበቀ የጤና መረጃ እንሰጣለን።",
        languageListUnavailable: "የቋንቋዎች ዝርዝር አሁን አይገኝም። እባክዎ በትንሽ ቆይታ እንደገና ይሞክሩ። 🙏",
      },

      language: {
        prompt: "እባክዎ ቋንቋዎን ይምረጡ",
        noneAvailable: "አሁን የሚገኝ ቋንቋ የለም። እባክዎ ቆይተው እንደገና ይመልከቱ። 🙏",
        privateChatOnly: "ቋንቋዎን መቀየር የሚችሉት ከጤናሊንክ ጋር በተናጠል ውይይት ውስጥ ብቻ ነው።",
        chooseAvailable: "እባክዎ ዝግጁ የሆነ ቋንቋ ይምረጡ።",
        setToast: "ቋንቋ ወደ {name} ተቀይሯል",
        changed: "ቋንቋ ወደ {name} ተቀይሯል።\n\nወደ ጤናሊንክ የጤና ትምህርት ቦት በደህና መጡ።",
        fallbackName: "እንግሊዝኛ",
      },

      content: {
        topicListTitle: "📚 የጤና ይዘቶች",
        topicListPrompt: "በ{lang} ማንበብ የሚፈልጉትን ርዕስ ይምረጡ፡",
        articleListPrompt: "በ{lang} ይገኛል። ጽሑፍ ይምረጡ፡",
        articleListTitlePrefix: "📚 ",
        articlesHeading: "ጽሑፎች",
        emptyTopic: "በ<b>{topic}</b> ስር የተዘጋጀ ጽሑፍ ገና የለም።\n\nእባክዎ በቅርቡ ይመልከቱ።",
        missingTranslationTitle: "በ{lang} ውስጥ ያለው ይዘት በቅርብ ይዘጋጃል።",
        missingTranslationPrompt: "ወይስ በ{fallback} ማንበብ ይፈልጋሉ?",
        noTopicsAnywhere: "በማንኛውም ንቁ ቋንቋ ወይም መገለጫ ስር የጤና ርዕሶች አሁን የሉም።",
        profilePreferences: "የመገለጫ ምርጫዎች",
        availabilityUnchecked:
          "በሁሉም ቋንቋዎች ያለውን ርዕስ አሁን ማረጋገጥ አልቻልኩም። ቋንቋዎን ወይም መገለጫዎን ይቀይሩ ወይም ቆይተው እንደገና ይሞክሩ።",
        noTopicsForProfile:
          "በ{language} ርዕሶች አሉ፣ ግን ከ{details} ጋር የሚዛመድ ርዕስ የለም። ይህን ምርጫ በ“መገለጫዬ” ይቀይሩ።",
        noTopicsForProfileOtherLanguages:
          "በ{language} ያሉት ርዕሶች ከ{details} ጋር አይዛመዱም። ከመገለጫዎ ጋር የሚዛመዱ ርዕሶች በ{otherLanguages} ይገኛሉ፤ ከታች ቋንቋ ይምረጡ ወይም መገለጫዎን ያሻሽሉ።",
        noTopicsInLanguage:
          "በ{language} ርዕሶች የሉም። ከመገለጫዎ ጋር የሚዛመዱ ርዕሶች በ{otherLanguages} ይገኛሉ፤ ከታች ቋንቋ ይምረጡ።",
        noTopicsForOtherProfiles:
          "ርዕሶች አሉ፣ ግን ከአሁኑ መገለጫዎ ({details}) ጋር የሚዛመዱ የሉም። በ“መገለጫዬ” ዝርዝሮችን ይቀይሩ።",
        noContentInLanguage:
          "በ{language} ለ<b>{topic}</b> የታተመ ይዘት የለም። በ{otherLanguages} ይገኛል፤ ከታች ቋንቋ ይምረጡ።",
        noContentAnywhere: "በማንኛውም ንቁ ቋንቋ ለ \"<b>{topic}</b>\" የታተመ ይዘት አሁን የለም።",
        unavailable: "ይህ ጽሑፍ አሁን አይገኝም።\n\nእባክዎ ርዕሱን እንደገና ይክፈቱ።",
        topicsMoved: "ይዘቶቹ ተዛውረዋል። አሁን ያለውን ዝርዝር እየከፈትነው ነው…",
        navigationMoved: "ቅንብሮችዎ ተቀይረዋል፤ በዚህ መንገድ ላይ አሁንም የሚገኘውን ቅርብ ርዕስ ከፍተናል።",
        navigationReturnedToRoots: "ቅንብሮችዎ ተቀይረዋል፤ በዚህ መንገድ ላይ የሚገኝ ርዕስ የለም። ዋና ርዕሶችን እያሳየን ነው።",
        oldTopicUnavailable:
          "በ{lang} ውስጥ ለዚህ ርዕስ የሚገኝ ንዑስ ርዕስ ወይም ጽሑፍ የለም። ከዚህ በታች ወዳለው {topic} መሄድ ይፈልጋሉ?",
        oldTopicUnavailableNoDescendant: "በ{lang} ውስጥ ከመረጡት ርዕስ በታች የሚገኝ ንዑስ ርዕስ ወይም ጽሑፍ የለም።",
      },

      menu: {
        title: "እንኳን ወደ ጤናሊንክ በደህና መጡ 👋",
        learn: "{label} — የጤና ይዘቶችን ይመልከቱ",
        language: "{label} — ቋንቋዎን ይቀይሩ",
        question: "{label} — የጤና ጥያቄ ይላኩ",
        profile: "{label} — መገለጫዎን ይመልከቱ ወይም ያሻሽሉ",
      },

      question: {
        privateChatOnly: "እባክዎ ጥያቄዎን ከጤናሊንክ ጋር በተናጠል ውይይት ውስጥ ይላኩ።",
        prompt: "ጥያቄዎን ይጠይቁ። እስከ 4,096 ፊደሎችን መጠቀም ይችላሉ።",
        empty: "እባክዎ ጥያቄ ይተይቡ፣ ወይም ለማቆም /cancel ይጠቀሙ።",
        tooLong: "ጥያቄዎ በጣም ረዥም ነው። እባክዎ ከ4,096 ፊደሎች በታች ያድርጉ።",
        submitted: "ጥያቄዎ ደርሶናል። በተቻለ ፍጥነት ምላሽ እንሰጣለን። 🙏",
        ideaPrompt: "ጥያቄዎን ወይም ሀሳብዎን ይላኩ",
        ideaUnavailable: "ይህ የጥያቄ ወይም የሀሳብ አማራጭ ከእንግዲህ አይገኝም። እባክዎ ርዕሱን እንደገና ይክፈቱ።",
        ideaSubmitted: "እናመሰግናለን። ስለ {topic} የላኩት ጥያቄ ወይም ሀሳብ ለጤናሊንክ ሰራተኞች ለግምገማ ተልኳል። 🙏",
        cancelled: "ጥያቄን ማስገባት ተሰርዟል።",
        requestCancelled: "የአሁኑ ጥያቄ ተሰርዟል።",
      },


      profile: {
        privateChatOnly: "እባክዎ መገለጫዎን ከጤናሊንክ ጋር በተናጠል ውይይት ውስጥ ያሻሽሉ።",
        summary: "መገለጫዎ፦\nቋንቋ፦ {language}\nየዕድሜ ክልል፦ {age}\nጾታ፦ {gender}\nሃይማኖት፦ {religion}",
        agePrompt: "የዕድሜ ክልልዎን ይምረጡ",
        genderPrompt: "ጾታዎን ይምረጡ",
        religionPrompt: "ሃይማኖትዎን ይምረጡ",
        editPrompt: "ማሻሻል የሚፈልጉትን የመገለጫ መረጃ ይምረጡ",
        optionsUnavailable: "እነዚህ ምርጫዎች አሁን አይገኙም። እባክዎ በኋላ እንደገና ይሞክሩ።",
        unavailable: "መገለጫዎን ማግኘት አልተቻለም። እባክዎ በትንሽ ቆይታ እንደገና ይሞክሩ።",
        saved: "ዝርዝሮዎ ተመዝግቧል። እናመሰግናለን። 🙏",
        updated: "መገለጫዎ ተሻሽሏል። እናመሰግናለን። 🙏",
        cancelled: "የመገለጫ ማሻሻያ ተሰርዟል።",
        reset: "ምርጫዎ ተሰርዟል።",
        fields: { age: "የዕድሜ ክልል", gender: "ጾታ", religion: "ሃይማኖት" },
        options: { gender: { male: "ወንድ", female: "ሴት" } },
      },

      errors: {
        unreachable: "አገልግሎቱን አሁን ማግኘት አልተቻለም። እባክዎ በትንሽ ቆይታ እንደገና ይሞክሩ። 🙏",
        rateLimit: "ጥያቄዎን በፍጥነት እያቀረቡ ነው። እባክዎ ትንሽ ቆይተው እንደገና ይሞክሩ።",
        generic: "ጥያቄዎን በማስተናገድ ላይ ሳለን ችግር አጋጥሟል። እባክዎ ቆይተው እንደገና ይሞክሩ። 🙏",
        networkConnection: "ከአገልግሎቱ ጋር መገናኘት አልተቻለም። እባክዎ የኢንተርኔት ግንኙነትዎን አረጋግጠው እንደገና ይሞክሩ። 🙏",
        networkTimeout: "ግንኙነቱ ምላሽ ለመስጠት ጊዜ ወስዷል። እባክዎ የኢንተርኔት ግንኙነትዎን አረጋግጠው እንደገና ይሞክሩ። 🙏",
        networkDns: "ከአገልግሎቱ ጋር መገናኘት አልተቻለም። እባክዎ የኢንተርኔት ግንኙነትዎን አረጋግጠው እንደገና ይሞክሩ።",
        databaseUnavailable:
          "ጊዜያዊ የአገልግሎት መቆራረጥ አጋጥሟል። እባክዎ በትንሽ ቆይታ እንደገና ይሞክሩ። 🙏 (ማጣቀሻ፦ {requestId})",
        databaseAuthentication:
          "ጊዜያዊ የአገልግሎት መቆራረጥ አጋጥሟል። እባክዎ በትንሽ ቆይታ እንደገና ይሞክሩ። 🙏 (ማጣቀሻ፦ {requestId})",
        databaseTimeout: "አገልግሎቱ ምላሽ ለመስጠት ረጅም ጊዜ ወስዷል። እባክዎ በትንሽ ቆይታ እንደገና ይሞክሩ። 🙏",
        databaseFailure:
          "ጥያቄዎን በማስተናገድ ላይ ሳለን ጊዜያዊ ችግር አጋጥሟል። እባክዎ በትንሽ ቆይታ እንደገና ይሞክሩ። 🙏 (ማጣቀሻ፦ {requestId})",
        serviceConfiguration: "ጊዜያዊ የአገልግሎት ችግር አጋጥሟል። እባክዎ በትንሽ ቆይታ እንደገና ይሞክሩ። 🙏",
        serviceFailure:
          "ጥያቄዎን በማስተናገድ ላይ ሳለን ችግር አጋጥሟል። እባክዎ ቆይተው እንደገና ይሞክሩ። 🙏 (ማጣቀሻ፦ {requestId})",
        invalidResponse: "ጊዜያዊ የአገልግሎት ችግር አጋጥሟል። እባክዎ በትንሽ ቆይታ እንደገና ይሞክሩ። 🙏",
        invalidInput: "ያስገቡት መረጃ ትክክል አይደለም። እባክዎ አረጋግጠው እንደገና ይሞክሩ።",
      },
    },
  },

  ktb: {
    languageNames: {
      en: "Engliizsstta",
      am: "Amaarssta",
      om: "Afaan Oromo",
      ti: "Tigrinya",
      sid: "Sidama",
      ktb: "Kambaatssata",
      wal: "Wolaytiyna",
    },
    rootWelcome: {
      generic:
        "Xeena Linkiba eman xummiin waalteentta! iinsiiha woroon yoo qome sawwittaakkaachchi doo'r  makanoki'nne xawa xuudiiha woroon fintantoo xawaakkata wiinshshyye!",
      male: "Xeena Linkiba eman xummiin waalteentta! iinsiiha woroon yoo qome sawwittaakkaachchi doo'r  makanoki'nne xawa xuudiiha woroon fintantoo xawaakkata wiinshshyye!",
      female:
        "Xeena Linkiba eman xummiin waalteentta! iinsiiha woroon yoo qome sawwittaakkaachchi doo'r  makanoki'nne xawa xuudiiha woroon fintantoo xawaakkata wiinshshyye!",
    },
    appDownload: {
      generic: {
        buttonLabel: "moobayili appa daqqi",
        prompt: "Xeenaa linki appa daqqiiha hassaantti ma'nnita doo'rri ",
        appStoreLabel: "App Store",
        playStoreLabel: "Google Play",
      },
      male: {
        buttonLabel: "moobayili appa daqqi",
        prompt: "Xeenaa linki appa daqqiiha hassaantti ma'nnita doo'rri ",
        appStoreLabel: "App Store",
        playStoreLabel: "Google Play",
      },
      female: {
        buttonLabel: "moobayili appa daqqi",
        prompt: "Xeenaa linki appa daqqiiha hassaantti ma'nnita doo'rri ",
        appStoreLabel: "App Store",
        playStoreLabel: "Google Play",
      },
    },
    questionSubmission: {
      generic: { buttonLabel: "xa'mmut te sawwitta hinccai" },
      male: { buttonLabel: "xa'mmut te sawwitta hinccai" },
      female: { buttonLabel: "xa'mmut te sawwitta hinccai" },
    },
    messages: {
      buttons: {
        language: "🌐 afoo",
        learn: "📚 ros",
        question: "❓ xa'mmuta",
        getApp: "📱 moobayili appa daqqi",
        profile: "👤 ii tannee",
        devReset: "ii tannee marrajja tema iins",
        back: "fanqal",
        home: "🏠 qome fulaanchu",
        rootTopics: "qome sawwittaakkaba mar",
        next: "awanaanchu",
        more: "viiduta xuudiiha",

        accept: "garita brita mar",
        cancel: "❌ bais",
        skip: "agurt hig",
      },

      start: {
        welcome: "Xeenaa linkiba eman xummiin waalt. kuun fayyima roshsha bootaa. affoo doo'rri",
        languageListUnavailable:
          "nii udiin hawwu qooccammeei. qawota jeechchoochchi zakkiin mookar🙏",
      },

      language: {
        prompt: "afoo doo'rri",
        noneAvailable: "ti laagat tesu yooba'a wolita jaata mookari 🙏",
        privateChatOnly: "laagata dooriiha dandeetaantii Xeenaa linkiin eranteet",
        chooseAvailable: "yoo afoo doo'rr",
        setToast: "afoo {name} doorammeeu",
        changed: "afoo {name} doorammeeu\n\neman Xeena liinki roshsha botiba xummiin walteentti",
        fallbackName: "Ingliizsstta",
      },

      content: {
        topicListTitle: "fayyima sawwittata",
        topicListPrompt: "{lang} laagaan anababii hassaanti ome sawwitta doo'rri",
        articleListPrompt: "{lang} laagaan yoou. swwitta doo'rri",
        articleListTitlePrefix: "📚 ",
        articlesHeading: "xuuffaakkata",
        emptyTopic:
          "<b>{topic}</b> yaano qome swwitaan kixxammee xuufuu yooba'a.\n\nwolita jaata fanqalt mookar",
        missingTranslationTitle: "{lang} afeen yoo xuufu baga bareen qixxamnu",
        missingTranslationPrompt: "te {fallback} afeen anababii hassan?",
        noTopicsAnywhere: "fayyima sawwittata jeechchoohaans yooba'a wolita jaata mookari 🙏",
        profilePreferences: "kii bikkii marrajja",
        availabilityUnchecked:
          "hundantta laagaan qome swwitta daqqiha dandinimba'a. laagata te marrajakki door",
        noTopicsForProfile:
          '{language} afeen qome swwittu yoou፣ ikkodaa "{details} " yaano anniin xaaccanoohu yooba\'a. marrajjakki doort mookar',
        noTopicsForProfileOtherLanguages:
          '{language} afeen yoo swwittaakkat "{details} " yaano anniin xaacitumba\'a.kesaa agudde sawwittaakkat "{otherLanguages}" yaano annen yoou.worron afoo doo\'rri te kii marrajjakki door',
        noTopicsInLanguage:
          "{language} afeen sawwittaakkat yooba'a. marraajiintakki aguxammat sawwittaakkat \"{otherLanguages}\" yaano annen yoou, woroon afoo doo'rr",
        noTopicsForOtherProfiles:
          "qome swwittaakkat yoou ikkodaa ({details}) marrajiin aguxmmat yooba'a. kii bikki marrajjaakkat door",
        noContentInLanguage:
          "{language} afeen (<b>{topic}</b>) yaano sawwittiiha qixxammeru yooba'a. {otherLanguages} yaano anneen yoou, woroon laagata doo'rr",
        noContentAnywhere: 'kan  \"<b>{topic}</b>\" yaano swwittan qixxameeru yooba\'a',
        unavailable: "ku xuufu teesu yooba'a\n\nqomes sawwitta tema fan",
        topicsMoved: "aphphaakkat shiinshshantteeu. teesu yoo fintuta fannayoomm",
        navigationMoved: "marrajjaakkat shiinshineemm ka woqqaan yoo shiin swwitta fannemm",
        navigationReturnedToRoots: "marrajjaakkat dooranteu kanne qome swwitta xuudinssayyoonkke",
        oldTopicUnavailable:
          "{lang} afeen kan swwittiiha qixxameeru yooba'a kanniichch woroon {topic}  yoo sawwitiba mariiha hassan?",
        oldTopicUnavailableNoDescendant:
          "{lang} afeen doo'rritoont qome sawwitt aazeen fintut yooba'a",
      },

      menu: {
        title: "Xeena linkiba eman xummiin waaltoontti",
        learn: "{label} — fayyima swwittaakkata xuud",
        language: "{label} — afoo door",
        question: "{label} — xa'mmuta sohiiha",
        profile: "{label} — kii bikkiiha yoo marrajja xuud te door",
      },

      question: {
        privateChatOnly: "xa'mmutta fayyima linkiba soh",
        prompt: "xa'mmi.4,096 fidala iiillanqaxee xaafiiha danditaant",
        empty: "xa'mmi te uurrisiiha /cacele yaanooha ta'mmi ",
        tooLong: "ጥያቄዎ በጣም ረዥም ነው። እባክዎ ከ4,096 ፊደሎች በታች ያድርጉ።",
        submitted: "xa'mmukki iiliteenne da'llin fanqashshuta assiiha akeenkaamm",
        ideaPrompt: "xa'mmukki te sawwittakki soh",
        ideaUnavailable: "ku dooratut kanniichch zakkiin lalanoba'a qome sawwitta fan",
        ideaSubmitted:
          'galaxinaammi " {topic} "  yaano swwittan sokkoontti xa\'mmut fayyima linki sarataynaakka sohammeeu',
        cancelled: "xa'mmutta xa'mmu ba'eeu",
        requestCancelled: "teeso xa'mmut baiteeu",
      },


      profile: {
        privateChatOnly: "marrajjaakkakki fayyima linkiin haasaawwit door",
        summary: "marrajjakk: \nafoo: {language}\numuru: {age}\nmegguta: {gender}\namma'nnatu: {religion}",
        agePrompt: "umuru doo'rr",
        genderPrompt: "meegguta doo'rr",
        religionPrompt: "ama'nnatukki doo'rr",
        editPrompt: "makkisiiha hassaantti xawa doo'rr",
        optionsUnavailable: "ti xawaakkat teesu yooba'a wolita jaata mookar",
        unavailable: "qwoat jeechchoochchi zakkiin mookar ",
        saved: "marrajukki xaaffammeeu galaxxinaammi ",
        updated: "marrajukki doorammeeu galaxxinaammi ",
        cancelled: "marrajja dooru agurteent",
        reset: "shiinshammeu",
        fields: { age: "umuru", gender: "meegguta", religion: "amma'nnatu" },
        options: { gender: { male: "goonchu", female: "meseleeta" } },
      },

      errors: {
        unreachable: "kaalatus teesoohaans daqqi dandeehamiba'a qwota jeechchoochch zakkiin mookar",
        rateLimit: "xa'mmuta hoolamita jaata xa'mmitayyoontt , qawota jeechchooch zakkiin mookar",
        generic: "xa'mmukki aaqinaniyaan hawwu qooccammeeu tema mookar",
        networkConnection: "'internet' hwwa! makkissi kei tema mookar ",
        networkTimeout: "qeraa'rruta jaata aaqqayyou internetaakki makkissi tema mookari ",
        networkDns: "internetaakki makkissi tema mookari ",
        databaseUnavailable:
          "jeechchoohaans nii udiin hawwu qoccammeeu,qota jeechchoochch zzakkiin mookar ",
        databaseAuthentication:
          "jeechchoohaans nii udiin hawwu qoccammeeu,qota jeechchoochch zzakkiin mookar ",
        databaseTimeout: "qeraa'rruta jaata aaqqayyou internetaakki makkissi tema mookari",
        databaseFailure: "xa'mmukki aaqinaniyaan hawwu qooccammeeu tema mookar",
        serviceConfiguration:
          "jeechchoohaans nii udiin hawwu qoccammeeu,qota jeechchoochch zzakkiin mookar ",
        serviceFailure: "xa'mmukki aaqinaniyaan hawwu qooccammeeu tema mookar",
        invalidResponse:
          "jeechchoohaans nii udiin hawwu qoccammeeu,qota jeechchoochch zzakkiin mookar ",
        invalidInput: "aagissoontti marrajju likkaaba'a makkis kei tema mookar",
      },
    },
  },
};

export const locales = Object.freeze(
  Object.fromEntries(Object.entries(staticTexts).map(([code, copy]) => [code, copy.messages]))
);

function getAudienceCopy(langCode, gender, section) {
  const language = staticTexts[langCode] ?? staticTexts[DEFAULT_LANGUAGE];
  const audience = gender === "male" || gender === "female" ? gender : "generic";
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
  return getAudienceCopy(langCode, gender, "appDownload");
}

export function getQuestionSubmissionText(langCode, gender) {
  return getAudienceCopy(langCode, gender, "questionSubmission");
}

export default staticTexts;
