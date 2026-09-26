import apiClient from '../apiClient.js';
import { DEFAULT_LANGUAGE, LANGUAGES_CACHE_MS } from './constants.js';

let cache = null;
let inFlight = null;

export function clearLanguageCache() {
  cache = null;
  inFlight = null;
}

export async function getLanguages({ maxAgeMs = LANGUAGES_CACHE_MS, force = false } = {}) {
  if (!force && cache && Date.now() - cache.fetchedAt < maxAgeMs) return cache.languages;

  inFlight ??= apiClient
    .listLanguages()
    .then(languages => {
      cache = { languages: Array.isArray(languages) ? languages : [], fetchedAt: Date.now() };
      return cache.languages;
    })
    .finally(() => {
      inFlight = null;
    });

  return inFlight;
}

export function getCachedLanguages() {
  return cache?.languages ?? [];
}

export async function getLanguageName(code, fallback = DEFAULT_LANGUAGE) {
  if (!code) return fallback;
  try {
    const languages = await getLanguages();
    return languages.find(language => language.code === code)?.name ?? code;
  } catch {
    return code;
  }
}
