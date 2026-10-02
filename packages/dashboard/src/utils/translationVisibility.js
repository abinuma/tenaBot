export function hasUntranslatedAncestor(categoryId, langCode, categories, includeCategory = false) {
  if (!categoryId || !langCode) return false;

  const categoriesById = new Map(categories.map(category => [category.id, category]));
  let current = categoriesById.get(categoryId);
  const visited = new Set();

  if (!includeCategory) current = current ? categoriesById.get(current.parentCategoryId) : null;

  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    if (!current.translations?.some(translation => translation.langCode === langCode)) return true;
    current = categoriesById.get(current.parentCategoryId);
  }

  return false;
}

export const HIDDEN_TRANSLATION_MESSAGE = 'Hidden from users: translate the parent topic first.';
