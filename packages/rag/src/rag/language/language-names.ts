/** Display names for Call #2 when the host does not send languageName. */
const NAMES: Record<string, string> = {
  en: 'English',
  eng: 'English',
  am: 'Amharic',
  or: 'Afaan Oromo',
  ar: 'Arabic',
  ti: 'Tigrinya',
  so: 'Somali',
  aa: 'Afar',
  fr: 'French',
};

export function languageDisplayName(code: string | null | undefined): string {
  const key = (code ?? '').trim().toLowerCase();
  if (!key) return 'English';
  return NAMES[key] ?? key;
}
