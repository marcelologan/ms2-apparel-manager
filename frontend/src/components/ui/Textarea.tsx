import { TextareaHTMLAttributes, useId } from 'react';

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
  mono?: boolean;
}

export function Textarea({
  label,
  error,
  helperText,
  mono = false,
  id,
  rows = 3,
  className = '',
  required,
  ...rest
}: TextareaProps) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;
  const errorId = `${textareaId}-error`;
  const helperId = `${textareaId}-helper`;

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label
          htmlFor={textareaId}
          className="text-xs font-medium tracking-wide text-ink-secondary"
        >
          {label}
          {required && (
            <span className="ml-1 text-status-danger" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}

      <textarea
        id={textareaId}
        rows={rows}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          error ? errorId : helperText ? helperId : undefined
        }
        className={`min-h-[88px] w-full resize-y rounded-lg border bg-elevated px-3 py-2 text-sm text-ink-primary placeholder:text-ink-secondary/60 transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 ${
          mono ? 'font-mono' : 'font-sans'
        } ${
          error
            ? 'border-status-danger focus:border-status-danger focus:ring-status-danger/30'
            : 'border-subtle focus:border-brand focus:ring-brand/30'
        } ${className}`}
        {...rest}
      />

      {error ? (
        <p id={errorId} role="alert" className="text-xs text-status-danger">
          {error}
        </p>
      ) : helperText ? (
        <p id={helperId} className="text-xs text-ink-secondary">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
