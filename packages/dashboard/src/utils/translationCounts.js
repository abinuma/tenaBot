export function translatedEntries(translations = [], currentOrSourceLangCode = null) {
  if (!Array.isArray(translations) || translations.length === 0) return [];

  if (currentOrSourceLangCode && translations.some(item => item.langCode === currentOrSourceLangCode)) {
    return translations.filter(translation => translation.langCode !== currentOrSourceLangCode);
  }

  const primaryCode = [...translations]
    .sort((left, right) => new Date(left.createdAt ?? 0) - new Date(right.createdAt ?? 0))[0]
    ?.langCode;

  return translations.filter(translation => translation.langCode !== primaryCode);
}

export function translationCount(translations = [], currentOrSourceLangCode = null) {
  return translatedEntries(translations, currentOrSourceLangCode).length;
}
