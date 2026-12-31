import { useRef } from 'react';
import EmptyState from './EmptyState.jsx';
import { formatErrorMessage } from '../../utils/formatError.js';

export default function DataTable({
  columns,
  rows,
  getRowKey,
  loading = false,
  error = null,
  emptyTitle,
  emptyDescription,
  onRetry,
  rowDrag,
  rowHover = true,
}) {
  const touchDragRef = useRef(null);

  function beginTouchDrag(event, row, dragEnabled) {
    if (!rowDrag || !dragEnabled || event.pointerType === 'mouse') return;
    event.preventDefault();
    event.stopPropagation();
    touchDragRef.current = { pointerId: event.pointerId, row };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    rowDrag.onDragStart?.(row);

    const preview = document.createElement('div');
    preview.textContent = rowDrag.getLabel?.(row) ?? row.slug ?? '';
    Object.assign(preview.style, {
      position: 'fixed',
      zIndex: '9999',
      pointerEvents: 'none',
      maxWidth: 'min(320px, calc(100vw - 32px))',
      overflow: 'hidden',
      padding: '8px 12px',
      border: '1px solid #e2e8f0',
      borderRadius: '8px',
      background: '#ffffff',
      boxShadow: '0 8px 24px rgba(15, 23, 42, 0.2)',
      color: '#1e293b',
      font: '600 12px system-ui, sans-serif',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      transform: 'translate(12px, 12px)',
    });
    document.body.append(preview);
    touchDragRef.current.preview = preview;

    const movePreview = moveEvent => {
      preview.style.left = `${moveEvent.clientX}px`;
      preview.style.top = `${moveEvent.clientY}px`;
    };
    movePreview(event);

    const finish = (dropEvent, shouldDrop) => {
      const active = touchDragRef.current;
      if (!active || active.pointerId !== dropEvent.pointerId) return;
      const element = document.elementFromPoint(dropEvent.clientX, dropEvent.clientY);
      const targetRow = element?.closest?.('tr[data-row-drag-id]');
      const targetId = targetRow?.dataset.rowDragId;
      const target = rows.find(item => String(item.id) === targetId);
      if (shouldDrop && target && target.id !== active.row.id) rowDrag.onDrop?.(target, active.row);
      active.preview?.remove();
      touchDragRef.current = null;
      rowDrag.onDragEnd?.();
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointermove', movePreview);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', cancel);
    };
    const move = moveEvent => {
      const active = touchDragRef.current;
      if (!active || active.pointerId !== moveEvent.pointerId) return;
      moveEvent.preventDefault();
      const element = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY);
      const targetRow = element?.closest?.('tr[data-row-drag-id]');
      const targetId = targetRow?.dataset.rowDragId;
      const target = rows.find(item => String(item.id) === targetId);
      if (target && target.id !== active.row.id) rowDrag.onDragOver?.(target);
    };
    const up = upEvent => finish(upEvent, true);
    const cancel = cancelEvent => finish(cancelEvent, false);
    document.addEventListener('pointermove', move, { passive: false });
    document.addEventListener('pointermove', movePreview, { passive: true });
    document.addEventListener('pointerup', up, { passive: false });
    document.addEventListener('pointercancel', cancel, { passive: false });
  }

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
        <p className="my-1.5">{formatErrorMessage(error)}</p>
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
                className={`whitespace-nowrap border-b border-slate-200 bg-white px-3 py-2.5 text-[9px] font-bold uppercase tracking-wider text-slate-400 ${column.align === 'right' ? 'text-right' : ''}`}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const dragEnabled = rowDrag?.canDrag?.(row) ?? false;
            return (
            <tr
              data-row-drag-id={rowDrag ? row.id : undefined}
              className={`${rowHover ? 'hover:bg-slate-50/70' : ''} ${rowDrag?.draggedId != null && rowDrag.draggedId === row.id ? 'opacity-50' : ''} ${rowDrag?.overId === row.id ? 'bg-brand-50' : ''}`}
              key={getRowKey ? getRowKey(row) : (row.id ?? index)}
              onDragOver={event => {
                if (!rowDrag || rowDrag.draggedId == null || rowDrag.draggedId === row.id) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = 'move';
                rowDrag.onDragOver?.(row);
              }}
              onDrop={event => {
                if (!rowDrag || rowDrag.draggedId == null) return;
                event.preventDefault();
                rowDrag.onDrop?.(row);
              }}
            >
              {columns.map(column => (
                <td
                  key={column.key}
                  className={`max-w-[370px] border-b border-slate-100 bg-white px-3 py-3 align-middle text-slate-700 last:border-0 ${column.align === 'right' ? 'text-right' : ''}`}
                >
                  {column.render
                    ? column.render(row, {
                        dragEnabled,
                        onDragStart: event => {
                          event.stopPropagation();
                          event.dataTransfer.effectAllowed = 'move';
                          event.dataTransfer.setData('text/plain', row.id);
                          const preview = document.createElement('div');
                          preview.textContent = rowDrag.getLabel?.(row) ?? row.slug ?? '';
                          Object.assign(preview.style, {
                            position: 'absolute',
                            top: '-1000px',
                            left: '-1000px',
                            maxWidth: '320px',
                            overflow: 'hidden',
                            padding: '8px 12px',
                            border: '1px solid #e2e8f0',
                            borderRadius: '8px',
                            background: '#fff',
                            boxShadow: '0 2px 8px rgba(15, 23, 42, 0.16)',
                            color: '#1e293b',
                            font: '600 12px system-ui, sans-serif',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          });
                          document.body.append(preview);
                          event.dataTransfer.setDragImage(preview, 12, 12);
                          window.setTimeout(() => preview.remove(), 0);
                          rowDrag.onDragStart?.(row);
                        },
                        onDragEnd: () => rowDrag.onDragEnd?.(),
                        onTouchDragStart: event => beginTouchDrag(event, row, dragEnabled),
                      })
                    : row[column.key]}
                </td>
              ))}
            </tr>
          );})}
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
