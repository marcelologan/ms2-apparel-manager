import { AlertTriangle, CheckCircle2, X, XCircle } from 'lucide-react';
import { ToastItem, ToastType } from '../../contexts/toast-context';

export interface ToastProps {
  toast: ToastItem;
  onDismiss: (id: string) => void;
}

interface ToastStyle {
  borderClass: string;
  iconClass: string;
  Icon: typeof CheckCircle2;
}

const TOAST_STYLES: Record<ToastType, ToastStyle> = {
  success: {
    borderClass: 'border-status-success/50',
    iconClass: 'text-status-success',
    Icon: CheckCircle2,
  },
  error: {
    borderClass: 'border-status-danger/50',
    iconClass: 'text-status-danger',
    Icon: XCircle,
  },
  warning: {
    borderClass: 'border-status-warning/50',
    iconClass: 'text-status-warning',
    Icon: AlertTriangle,
  },
};

export function Toast({ toast, onDismiss }: ToastProps) {
  const style = TOAST_STYLES[toast.type];
  const Icon = style.Icon;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border bg-elevated px-4 py-3 shadow-xl ${style.borderClass}`}
    >
      <Icon
        className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconClass}`}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        {toast.title && (
          <p className="text-xs font-semibold text-ink-primary">
            {toast.title}
          </p>
        )}
        <p className="text-xs text-ink-secondary">{toast.message}</p>
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Fechar notificação"
        className="rounded p-0.5 text-ink-secondary transition-colors hover:bg-surface hover:text-ink-primary cursor-pointer"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

export interface ToastContainerProps {
  toasts: readonly ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      aria-label="Notificações"
      className="pointer-events-none fixed right-4 top-4 z-50 flex w-full max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
