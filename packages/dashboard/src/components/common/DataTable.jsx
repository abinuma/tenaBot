import EmptyState from './EmptyState.jsx';

export default function DataTable({ columns, rows, getRowKey, loading = false, error = null, emptyTitle, emptyDescription, onRetry }) {
  if (loading && rows.length === 0) return <div className="table-state" role="status">Loading records…</div>;
  if (error && rows.length === 0) {
    return <div className="table-error" role="alert"><strong>Couldn’t load records</strong><p>{error.message}</p>{onRetry && <button type="button" onClick={onRetry}>Try again</button>}</div>;
  }
  if (rows.length === 0) return <EmptyState title={emptyTitle} description={emptyDescription} />;
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead><tr>{columns.map(column => <th key={column.key} scope="col" className={column.align === 'right' ? 'cell-right' : ''}>{column.label}</th>)}</tr></thead>
        <tbody>{rows.map((row, index) => <tr key={getRowKey ? getRowKey(row) : row.id ?? index}>{columns.map(column => <td key={column.key} className={column.align === 'right' ? 'cell-right' : ''}>{column.render ? column.render(row) : row[column.key]}</td>)}</tr>)}</tbody>
      </table>
      {loading && <div className="table-refreshing" aria-live="polite">Refreshing…</div>}
    </div>
  );
}
