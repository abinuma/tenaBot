/**
 * Amharic (am) translation.
 *
 * Adding a locale: copy this shape, keep every key from locales/en.js, and register the
 * file in ./index.js. Tests fail until the new locale is complete, and any key that is
 * still missing simply falls back to English at runtime.
 */
export default {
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
    languageListUnavailable:
      'የቋንቋ ዝርዝር አሁን ያልተገኘ ነው። እባክዎ በአንድ ሰዓት ውስጥ እንደገና ይሞክሩ። 🙏',
  },

  language: {
    // Bilingual by design, mirroring the English prompt.
    prompt: 'እባክዎ ቋንቋዎን ይምረጡ፡\nPlease select your language:',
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
    availabilityUnchecked: 'በሁሉም ቋንቋዎች ያለውን ርዕስ አሁን ማረጋገጥ አልቻልኩም። ቋንቋዎን ወይም መገለጫዎን ይቀይሩ ወይም ቆይተው እንደገና ይሞክሩ።',
    noTopicsForProfile: 'በ{language} ርዕሶች አሉ፣ ግን ከ{details} ጋር የሚዛመድ ርዕስ የለም። ይህን ምርጫ በ“መገለጫዬ” ይቀይሩ።',
    noTopicsForProfileOtherLanguages: 'በ{language} ያሉት ርዕሶች ከ{details} ጋር አይዛመዱም። ከመገለጫዎ ጋር የሚዛመዱ ርዕሶች በ{otherLanguages} ይገኛሉ፤ ከታች ቋንቋ ይምረጡ ወይም መገለጫዎን ያሻሽሉ።',
    noTopicsInLanguage: 'በ{language} ርዕሶች የሉም። ከመገለጫዎ ጋር የሚዛመዱ ርዕሶች በ{otherLanguages} ይገኛሉ፤ ከታች ቋንቋ ይምረጡ።',
    noTopicsForOtherProfiles: 'ርዕሶች አሉ፣ ግን ከአሁኑ መገለጫዎ ({details}) ጋር የሚዛመዱ የሉም። በ“መገለጫዬ” ዝርዝሮችን ይቀይሩ።',
    noContentInLanguage: 'በ{language} ለ<b>{topic}</b> የታተመ ይዘት የለም። በ{otherLanguages} ይገኛል፤ ከታች ቋንቋ ይምረጡ።',
    noContentAnywhere: 'በማንኛውም ንቁ ቋንቋ ለ<b>{topic}</b> የታተመ ይዘት አሁን የለም።',
    unavailable: 'ይህ ሐረስ ከዚህ በኋላ የለም።\n\nእባክዎ ይዘቱን እንደገና ይክፈቱ።',
    topicsMoved: 'ይዘቶቹ ተዛውረዋል። አሁን ያለውን ዝርዝር እየከፈትነው ነው…',
    navigationMoved: 'ቅንብሮችዎ ተቀይረዋል፤ በዚህ መንገድ ላይ አሁንም የሚገኘውን ቅርብ ርዕስ ከፍተናል።',
    navigationReturnedToRoots: 'ቅንብሮችዎ ተቀይረዋል፤ በዚህ መንገድ ላይ የሚገኝ ርዕስ የለም። ዋና ርዕሶችን እያሳየን ነው።',
    oldTopicUnavailable: 'በ{lang} ውስጥ ለዚህ ርዕስ የሚገኝ ንዑስ ርዕስ ወይም ጽሑፍ የለም። ከዚህ በታች ወዳለው {topic} መሄድ ይፈልጋሉ?',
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
    nonUrgent:
      'በአድራምነት የማይሆኑ የጤና ጥያቄዎችን ለመጠየቅ የቴናሊንክ ድጋፍ ቡድንን በ“{question}” ያግኙ።',
  },

  appDownload: {
    prompt: 'የቴናሊንክ መተግበሪያን ለማግኘት የሚፈልጉትን መደብር ይምረጡ፦',
    appStore: 'App Store',
    playStore: 'Google Play',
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
    databaseUnavailable: 'የቴናሊንክ ዳታቤዝ አሁን ሊደረስበት አልቻለም። የአገልግሎቱ ቡድን የዳታቤዝ ግንኙነቱን ማረጋገጥ አለበት (ማጣቀሻ፦ {requestId})። እባክዎ በትንሽ ቆይታ ይሞክሩ።',
    databaseAuthentication: 'ቴናሊንክ ከዳታቤዙ ጋር ማረጋገጥ አልቻለም። የአገልግሎቱ ቡድን የዳታቤዝ ማስረጃዎችን ማረጋገጥ አለበት (ማጣቀሻ፦ {requestId})።',
    databaseTimeout: 'የቴናሊንክ ዳታቤዝ ለመመለስ ብዙ ጊዜ ወሰደ። እባክዎ በትንሽ ቆይታ ይሞክሩ።',
    databaseFailure: 'ቴናሊንክ የዳታቤዝ ጥያቄን ማጠናቀቅ አልቻለም (ማጣቀሻ፦ {requestId})። እባክዎ እንደገና ይሞክሩ፤ ከቀጠለ ድጋፍን ያነጋግሩ።',
    serviceConfiguration: 'የቴናሊንክ አገልግሎት ቅንብር ማስተካከያ ይፈልጋል። እባክዎ ድጋፍን ያነጋግሩ።',
    serviceFailure: 'በቴናሊንክ አገልግሎት ላይ ያልተጠበቀ ስህተት ተከስቷል (ማጣቀሻ፦ {requestId})። እባክዎ እንደገና ይሞክሩ፤ ከቀጠለ ድጋፍን ያነጋግሩ።',
    invalidResponse: 'የቴናሊንክ አገልግሎት ምላሹ ሊነበብ አልቻለም። እባክዎ በትንሽ ቆይታ ይሞክሩ።',
  },
};
