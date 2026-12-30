/** Decision-tree languages — RAG must refuse these (mobile routes to chatbot). */
export const RAG_UNSUPPORTED_LANG_CODES = new Set(['wal', 'hdy', 'ktb', 'sid']);

export function isRagUnsupportedLanguageCode(
  code: string | null | undefined,
): boolean {
  if (!code) return false;
  return RAG_UNSUPPORTED_LANG_CODES.has(code.trim().toLowerCase());
}
