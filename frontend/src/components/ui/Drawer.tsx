import { ReactNode, useEffect, useId } from 'react';
import { X } from 'lucide-react';
import { Button } from './Button';

export type DrawerSize = 'md' | 'lg' | 'xl';

export interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  headerExtra?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: DrawerSize;
  closeDisabled?: boolean;
}

const SIZE_CLASSES: Record<DrawerSize, string> = {
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-3xl',
};

export function Drawer({
  isOpen,
  onClose,
  title,
  subtitle,
  headerExtra,
  children,
  footer,
  size = 'lg',
  closeDisabled = false,
}: DrawerProps) {
  const titleId = useId();
  const subtitleId = useId();

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !closeDisabled) {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, closeDisabled]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={subtitle ? subtitleId : undefined}
    >
      <div
        className="fixed inset-0 bg-app/80 backdrop-blur-xs"
        onClick={() => {
          if (!closeDisabled) {
            onClose();
          }
        }}
        aria-hidden="true"
      />

      <aside
        className={`relative z-10 flex h-full w-full ${SIZE_CLASSES[size]} flex-col border-l border-subtle bg-surface shadow-2xl`}
      >
        <header className="flex items-start justify-between gap-4 border-b border-subtle px-6 py-4">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id={titleId}
                className="text-base font-semibold text-ink-primary"
              >
                {title}
              </h2>
              {headerExtra}
            </div>
            {subtitle && (
              <p id={subtitleId} className="text-xs text-ink-secondary">
                {subtitle}
              </p>
            )}
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            disabled={closeDisabled}
            aria-label="Fechar painel lateral"
            className="shrink-0 px-2"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>

        {footer && (
          <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-subtle bg-surface px-6 py-4">
            {footer}
          </footer>
        )}
      </aside>
    </div>
  );
}
