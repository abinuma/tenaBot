import EmptyState from './EmptyState.jsx';

export default function DataTable({
  columns,
  rows,
  getRowKey,
  loading = false,
  error = null,
  emptyTitle,
  emptyDescription,
  onRetry,
}) {
  if (loading && rows.length === 0)
    return (
      <div className="px-3 py-7 text-center text-[11px] text-slate-400" role="status">
        Loading records…
      </div>
    );
  if (error && rows.length === 0) {
    return (
      <div
        className="my-2 rounded-lg border border-rose-200 bg-rose-50/60 p-4 text-[11px] text-rose-900"
        role="alert"
      >
        <strong>Couldn’t load records</strong>
        <p className="my-1.5">{error.message}</p>
        {onRetry && (
          <button
            className="p-0 text-[10px] font-bold text-brand-700 hover:underline"
            type="button"
            onClick={onRetry}
          >
            Try again
          </button>
        )}
      </div>
    );
  }
  if (rows.length === 0) return <EmptyState title={emptyTitle} description={emptyDescription} />;
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full border-collapse text-left text-[11px]">
        <thead>
          <tr>
            {columns.map(column => (
              <th
                key={column.key}
                scope="col"
                className={`whitespace-nowrap border-b border-slate-200 px-3 py-2.5 text-[9px] font-bold uppercase tracking-wider text-slate-400 ${column.align === 'right' ? 'text-right' : ''}`}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              className="hover:bg-slate-50/70"
              key={getRowKey ? getRowKey(row) : (row.id ?? index)}
            >
              {columns.map(column => (
                <td
                  key={column.key}
                  className={`max-w-[370px] border-b border-slate-100 px-3 py-3 align-middle text-slate-500 last:border-0 ${column.align === 'right' ? 'text-right' : ''}`}
                >
                  {column.render ? column.render(row) : row[column.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {loading && (
        <div
          className="sticky left-0 bg-slate-50 px-2.5 py-1.5 text-[9px] text-slate-500"
          aria-live="polite"
        >
          Refreshing…
        </div>
      )}
    </div>
  );
}
