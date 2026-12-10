import { ReactNode } from 'react';

export type BadgeVariant =
  | 'neutral'
  | 'primary'
  | 'secondary'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger';

export interface BadgeProps {
  variant?: BadgeVariant;
  mono?: boolean;
  children: ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'border-subtle bg-elevated text-ink-secondary',
  primary: 'border-brand/35 bg-brand/15 text-brand',
  secondary:
    'border-brand-secondary/50 bg-brand-secondary/20 text-ink-primary',
  accent: 'border-brand-accent/40 bg-brand-accent/15 text-brand-accent',
  success: 'border-status-success/40 bg-status-success/15 text-status-success',
  warning: 'border-status-warning/40 bg-status-warning/15 text-status-warning',
  danger: 'border-status-danger/40 bg-status-danger/15 text-status-danger',
};

export function Badge({
  variant = 'neutral',
  mono = false,
  children,
  className = '',
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium leading-5 ${
        mono ? 'font-mono' : 'font-sans'
      } ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
