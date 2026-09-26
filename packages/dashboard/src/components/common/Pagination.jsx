export default function Pagination({ page, limit, total, totalPages, onPageChange, label = 'items' }) {
  const pages = Math.max(1, totalPages || Math.ceil(total / limit) || 1);
  const first = total === 0 ? 0 : (page - 1) * limit + 1;
  const last = Math.min(page * limit, total);
  return (
    <nav className="pagination" aria-label={`${label} pagination`}>
      <span className="pagination-count">Showing <strong>{first}–{last}</strong> of <strong>{total}</strong> {label}</span>
      <div className="pagination-controls">
        <button type="button" onClick={() => onPageChange(Math.max(1, page - 1))} disabled={page <= 1} aria-label="Previous page">← <span>Previous</span></button>
        <span className="pagination-page">{page} / {pages}</span>
        <button type="button" onClick={() => onPageChange(Math.min(pages, page + 1))} disabled={page >= pages} aria-label="Next page"><span>Next</span> →</button>
      </div>
    </nav>
  );
}
