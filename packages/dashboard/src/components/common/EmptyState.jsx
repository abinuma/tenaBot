export default function EmptyState({ title = 'Nothing to show yet', description, action }) {
  return (
    <div className="flex flex-col items-center px-3 py-6 text-center text-slate-500" role="status">
      <span
        className="mb-2 grid h-8 w-8 place-items-center rounded-xl bg-brand-50 text-brand-600"
        aria-hidden="true"
      >
        ✳
      </span>
      <strong className="text-xs text-slate-700">{title}</strong>
      {description && (
        <p className="mt-1 max-w-sm text-[11px] leading-relaxed text-slate-400">{description}</p>
      )}
      {action}
    </div>
  );
}
