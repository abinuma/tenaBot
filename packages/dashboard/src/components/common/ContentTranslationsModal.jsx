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
  const sourceTranslation =
    (allowedLanguageCodes?.length === 1
      ? translations.find(item => item.langCode === allowedLanguageCodes[0])
      : null) ??
    translations.find(item => item.langCode === sourceLanguageCode) ??
    translations[0];

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/40 p-4"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="my-6 max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7"
        role="dialog"
        aria-modal="true"
        aria-labelledby="content-translations-title"
      >
        <header className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="mb-1 text-[9px] font-extrabold tracking-[1.5px] text-brand-600">ARTICLE LANGUAGES</p>
            <h2 id="content-translations-title" className="m-0 font-serif text-2xl font-medium text-slate-800">
              {sourceTranslation?.title ?? 'Article translations'}
            </h2>
            <p className="mb-0 mt-2 text-xs text-slate-500">
              {content.category?.slug ?? (content.contentType === 'INTRODUCTION' ? 'Root level' : 'Category unavailable')}
            </p>
          </div>
          <button
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            type="button"
            onClick={onClose}
          >
            Close
          </button>
        </header>

        <div className="grid gap-3">
          {visibleTranslations.map(translation => {
            const language = languages.find(item => item.code === translation.langCode);
            const isOriginal = translation.langCode === sourceLanguageCode;
            return (
              <article className="rounded-xl border border-slate-200 p-4" key={translation.langCode}>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="m-0 text-xs font-bold text-slate-700">
                      {language?.name ?? translation.langCode}
                    </h3>
                    {isOriginal && <span className="rounded-full bg-brand-50 px-2 py-1 text-[9px] font-bold text-brand-700">Original</span>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {renderTranslationStatus?.(translation) ?? <StatusBadge status={translation.status} />}
                    <span className="text-[10px] text-slate-500">Updated {formatUpdatedAt(translation.updatedAt)}</span>
                  </div>
                </div>
                <h4 className="mb-2 mt-0 text-sm font-semibold text-slate-800">{translation.title}</h4>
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
