export function translatedEntries(translations = [], sourceLangCode = null) {
  if (!Array.isArray(translations) || translations.length === 0) return [];

  const sourceCode = sourceLangCode
    ?? [...translations]
      .sort((left, right) => new Date(left.createdAt ?? 0) - new Date(right.createdAt ?? 0))[0]
      ?.langCode;

  return translations.filter(translation => translation.langCode !== sourceCode);
}

export function translationCount(translations = [], sourceLangCode = null) {
  return translatedEntries(translations, sourceLangCode).length;
}
