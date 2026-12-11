import { InputHTMLAttributes, useId } from 'react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  mono?: boolean;
  wrapperClassName?: string;
}

export function Input({
  label,
  error,
  helperText,
  mono = false,
  wrapperClassName = '',
  id,
  className = '',
  required,
  ...rest
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const helperId = `${inputId}-helper`;

  return (
    <div className={`grid content-start gap-1.5 ${wrapperClassName}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="self-end text-xs font-medium tracking-wide text-ink-secondary"
        >
          {label}
          {required && (
            <span className="ml-1 text-status-danger" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}

      <input
        id={inputId}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          error ? errorId : helperText ? helperId : undefined
        }
        className={`h-10 w-full rounded-lg border bg-elevated px-3 text-sm text-ink-primary placeholder:text-ink-secondary/60 transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 ${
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
