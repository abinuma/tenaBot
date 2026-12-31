import StatusBadge from './StatusBadge.jsx';

function formatUpdatedAt(value) {
  if (!value) return 'Update date unavailable';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Update date unavailable';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export default function ContentTranslationsModal({
  content,
  languages = [],
  categories = [],
  allowedLanguageCodes,
  renderTranslationStatus,
  renderTranslationActions,
  renderTranslationVisibility,
  missingTranslationAction,
  error = '',
  onClose,
}) {
  if (!content) return null;

  const translations = content.translations ?? [];
  const sourceLanguageCode = content.sourceLangCode ?? translations[0]?.langCode ?? '';
  const visibleTranslations = translations
    .filter(translation => !allowedLanguageCodes || allowedLanguageCodes.includes(translation.langCode))
    .sort((left, right) => {
      if (left.langCode === sourceLanguageCode) return -1;
      if (right.langCode === sourceLanguageCode) return 1;
      return left.langCode.localeCompare(right.langCode);
    });
  const category = categories.find(item => item.id === content.categoryId) ?? content.category;

  return (
    <div
      className="fixed inset-0 z-50 grid items-start justify-items-center overflow-y-auto bg-slate-800/50 p-3 sm:place-items-center sm:bg-slate-950/40 sm:p-4"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="mt-1 max-h-[calc(100vh-24px)] w-full max-w-3xl overflow-y-auto rounded-lg border border-slate-200 bg-white p-4 shadow-xl sm:my-6 sm:max-h-[90vh] sm:rounded-2xl sm:border-0 sm:p-7 sm:shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="content-translations-title"
      >
        <header className="mb-6 flex items-center justify-between gap-4 sm:mb-5">
          <button
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:px-3"
            type="button"
            onClick={onClose}
          >
            <span className="text-base leading-none sm:hidden" aria-hidden="true">×</span>
            <span className="hidden sm:inline">Close</span>
            <span className="sr-only sm:hidden">Close</span>
          </button>
          <span className="text-xs font-medium text-slate-500 sm:hidden">
            {visibleTranslations.length} {visibleTranslations.length === 1 ? 'version' : 'versions'}
          </span>
        </header>

        <div className="grid gap-6 sm:gap-3">
          {visibleTranslations.map(translation => {
            const language = languages.find(item => item.code === translation.langCode);
            const categoryName = category?.translations?.find(item => item.langCode === translation.langCode)?.name;
            return (
              <article className="rounded-xl border border-slate-200 p-4" key={translation.langCode}>
                <div className="mb-2 flex items-start justify-between gap-3 sm:mb-3">
                  <div>
                    <p className="mb-1 mt-0 text-xs font-bold leading-5 tracking-wide text-brand-600">
                      {language?.name ?? translation.langCode ?? 'Unknown language'}
                    </p>
                    <p className="m-0 hidden text-xs text-slate-500 sm:block">
                      {categoryName ?? category?.slug ?? (content.contentType === 'INTRODUCTION' ? 'Root level' : 'Category unavailable')}
                    </p>
                  </div>
                  {renderTranslationStatus?.(translation) ?? <StatusBadge status={translation.status} />}
                </div>
                {translation.title && (
                  <p className="mb-2 mt-0 text-sm font-semibold leading-5 text-slate-900 sm:hidden">
                    {translation.title}
                  </p>
                )}
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-500">Updated {formatUpdatedAt(translation.updatedAt)}</span>
                </div>                
                <p className="m-0 whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-600">{translation.body}</p>
                {renderTranslationVisibility?.(translation)}
                {translation.mediaUrl && (
                  <a
                    className="mt-3 inline-block break-all text-xs font-semibold text-brand-700 underline"
                    href={translation.mediaUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View attached media
                  </a>
                )}
                {renderTranslationActions?.(translation)}
              </article>
            );
          })}
          {!visibleTranslations.length && <p className="m-0 text-xs text-slate-500">No translations are available to display.</p>}
          {missingTranslationAction}
          {error && <p className="mb-0 mt-4 text-xs text-rose-700" role="alert">{error}</p>}
        </div>
      </section>
    </div>
  );
}
