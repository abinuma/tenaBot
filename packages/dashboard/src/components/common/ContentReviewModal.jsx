import StatusBadge from './StatusBadge.jsx';

export default function ContentReviewModal({ content, languages = [], busy = false, error = '', onClose, onStatusChange, renderTranslationVisibility }) {
  if (!content) return null;

  const isPublished = content.status === 'PUBLISHED';
  const translations = content.translations ?? [];

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/40 p-4"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <section
        className="my-6 max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7"
        role="dialog"
        aria-modal="true"
        aria-labelledby="content-review-title"
      >
        <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="mb-1 text-[9px] font-extrabold tracking-[1.5px] text-brand-600">CONTENT REVIEW</p>
            <h2 id="content-review-title" className="m-0 font-serif text-2xl font-medium text-slate-800">
              {content.contentType === 'INTRODUCTION' ? 'Review introductory content' : 'Review article'}
            </h2>
            <p className="mb-0 mt-2 text-xs text-slate-500">
              {content.category?.slug ?? (content.contentType === 'INTRODUCTION' ? 'Root level' : 'Category unavailable')}
            </p>
          </div>
          <StatusBadge status={content.status} />
        </header>

        <div className="grid gap-3">
          {translations.map(translation => (
            <article className="rounded-xl border border-slate-200 p-4" key={translation.langCode}>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <h3 className="m-0 text-xs font-bold text-slate-700">
                  {languages.find(l => l.code === translation.langCode)?.name ?? translation.langCode}
                </h3>
                {translation.langCode === (content.sourceLangCode ?? translations[0]?.langCode) && (
                  <span className="rounded-full bg-brand-50 px-2 py-1 text-[9px] font-bold text-brand-700">Original</span>
                )}
              </div>
              <h4 className="mb-2 mt-0 text-sm font-semibold text-slate-800">{translation.title}</h4>
              <p className="m-0 whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-600">
                {translation.body}
              </p>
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
            </article>
          ))}
          {!translations.length && <p className="m-0 text-xs text-slate-500">This content has no translations yet.</p>}
        </div>

        {error && <p className="mb-0 mt-4 text-xs text-rose-700" role="alert">{error}</p>}

        <footer className="mt-6 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            type="button"
            disabled={busy}
            onClick={onClose}
          >
            Close
          </button>
          <button
            className={`rounded-lg px-4 py-2 text-xs font-bold text-white disabled:opacity-50 ${isPublished ? 'bg-amber-600 hover:bg-amber-700' : 'bg-brand-600 hover:bg-brand-700'}`}
            type="button"
            disabled={busy || !translations.length}
            onClick={() => onStatusChange(content, isPublished ? 'UNPUBLISHED' : 'PUBLISHED')}
          >
            {busy ? 'Saving…' : isPublished ? 'Unpublish' : 'Publish'}
          </button>
        </footer>
      </section>
    </div>
  );
}
