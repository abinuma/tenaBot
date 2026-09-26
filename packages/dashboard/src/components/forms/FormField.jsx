export function FormField({ label, id, hint, error, className = '', children, ...props }) {
  return (
    <div className={`form-field ${className}`}>
      <label htmlFor={id}>{label}</label>
      {children ?? <input id={id} aria-invalid={Boolean(error)} aria-describedby={[hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined} {...props} />}
      {hint && <small id={`${id}-hint`}>{hint}</small>}
      {error && <small id={`${id}-error`} className="field-error" role="alert">{error}</small>}
    </div>
  );
}

export function SelectField({ label, id, options, placeholder, ...props }) {
  return <FormField label={label} id={id}><select id={id} {...props}>{placeholder && <option value="">{placeholder}</option>}{options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></FormField>;
}

export function TextAreaField({ label, id, ...props }) {
  return <FormField label={label} id={id}><textarea id={id} {...props} /></FormField>;
}
