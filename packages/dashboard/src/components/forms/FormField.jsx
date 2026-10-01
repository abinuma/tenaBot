export function FormField({ label, id, hint, error, className = '', children, ...props }) {
  return (
    <div className={`grid min-w-0 gap-[6px] ${className}`}>
      <label className="m-0 block text-[11px] leading-[14px] font-bold text-slate-700" htmlFor={id}>{label}</label>
      {children ?? <input className="min-h-10 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-ink outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-50" id={id} aria-invalid={Boolean(error)} aria-describedby={[hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined} {...props} />}
      {hint && <small className="text-[10px] leading-relaxed text-slate-400" id={`${id}-hint`}>{hint}</small>}
      {error && <small id={`${id}-error`} className="text-[10px] text-rose-700" role="alert">{error}</small>}
    </div>
  );
}

export function SelectField({ label, id, options, placeholder, ...props }) {
  return <FormField label={label} id={id}><select className="min-h-10 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-ink outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-50" id={id} {...props}>{placeholder && <option value="">{placeholder}</option>}{options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></FormField>;
}

export function TextAreaField({ label, id, ...props }) {
  return <FormField label={label} id={id}><textarea className="min-h-24 w-full min-w-0 resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-ink outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-50" id={id} {...props} /></FormField>;
}
