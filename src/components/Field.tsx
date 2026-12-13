// Label + hint + error wrapper so every field is labelled and described the
// same way (WCAG 1.3.1, 3.3.1, 3.3.2). Pass the control as children and give
// it id={id}, aria-describedby={describedBy(id, hint, error)} and
// aria-invalid={!!error}.
export function describedBy(id: string, hint?: React.ReactNode, error?: string) {
  return [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
}

export default function Field({
  id, label, hint, error, optional, children, className = "",
}: {
  id: string;
  label: string;
  hint?: React.ReactNode;
  error?: string;
  optional?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="label">
        {label}
        {optional && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      {hint && (
        <span id={`${id}-hint`} className="hint">
          {hint}
        </span>
      )}
      {children}
      {error && (
        <span id={`${id}-error`} className="field-error">
          <span aria-hidden="true">! </span>
          {error}
        </span>
      )}
    </div>
  );
}
