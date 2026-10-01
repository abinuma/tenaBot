import BackIcon from './BackIcon.jsx';

export default function Pagination({
  page,
  limit,
  total,
  totalPages,
  onPageChange,
  label = 'items',
}) {
  if (total <= limit) return null;

  const pages = Math.max(1, totalPages || Math.ceil(total / limit) || 1);
  const first = total === 0 ? 0 : (page - 1) * limit + 1;
  const last = Math.min(page * limit, total);
  return (
    <nav
      className="flex flex-col items-start justify-between gap-3 py-3 text-[10px] text-slate-400 sm:flex-row sm:items-center"
      aria-label={`${label} pagination`}
    >
      <span>
        Showing{' '}
        <strong className="text-slate-600">
          {first}–{last}
        </strong>{' '}
        of <strong className="text-slate-600">{total}</strong> {label}
      </span>
      <div className="flex items-center gap-2.5">
        <button
          className="min-h-8 rounded-md border border-slate-200 bg-white px-2 text-[10px] text-slate-600 enabled:hover:border-brand-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-300"
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <BackIcon className="mx-1 h-4 w-4" />
        </button>
        <span className="min-w-10 text-center text-slate-600">
          {page} / {pages}
        </span>
        <button
          className="min-h-8 rounded-md border border-slate-200 bg-white px-2 text-[10px] text-slate-600 enabled:hover:border-brand-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-300"
          type="button"
          onClick={() => onPageChange(Math.min(pages, page + 1))}
          disabled={page >= pages}
          aria-label="Next page"
        >
          <span>Next</span> →
        </button>
      </div>
    </nav>
  );
}
