import { KeyboardEvent, ReactNode } from 'react';
import { AlertTriangle, Inbox, RotateCw } from 'lucide-react';
import { Button } from './Button';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right' | 'center';
  headerClassName?: string;
  cellClassName?: string;
  render: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  columns: readonly DataTableColumn<T>[];
  data: readonly T[];
  rowKey: (row: T) => string | number;
  actions?: (row: T) => ReactNode;
  actionsHeader?: string;
  onRowClick?: (row: T) => void;
  isLoading?: boolean;
  loadingRows?: number;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
}

const ALIGN_CLASSES: Record<'left' | 'right' | 'center', string> = {
  left: 'text-left',
  right: 'text-right',
  center: 'text-center',
};

export function DataTable<T>({
  columns,
  data,
  rowKey,
  actions,
  actionsHeader = 'Ações',
  onRowClick,
  isLoading = false,
  loadingRows = 5,
  error = null,
  onRetry,
  emptyTitle = 'Nenhum registro encontrado.',
  emptyDescription = 'Ajuste os filtros ou crie um novo item.',
  emptyAction,
}: DataTableProps<T>) {
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-status-danger/35 bg-surface px-6 py-12 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-status-danger/15 text-status-danger">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>
        <h3 className="mt-3 text-sm font-semibold text-ink-primary">
          Erro ao carregar dados
        </h3>
        <p className="mt-1 max-w-md text-xs text-ink-secondary">{error}</p>
        {onRetry && (
          <div className="mt-4">
            <Button
              variant="secondary"
              size="sm"
              onClick={onRetry}
              leftIcon={<RotateCw className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Tentar novamente
            </Button>
          </div>
        )}
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="overflow-hidden rounded-xl border border-subtle bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-subtle bg-elevated/70">
                {columns.map((column) => (
                  <th
                    key={column.key}
                    className={`px-4 py-3 text-xs font-semibold uppercase tracking-wider text-ink-secondary ${
                      ALIGN_CLASSES[column.align ?? 'left']
                    }`}
                  >
                    {column.header}
                  </th>
                ))}
                {actions && (
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                    {actionsHeader}
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-subtle">
              {Array.from({ length: loadingRows }).map((_, rowIndex) => (
                <tr key={`skeleton-${rowIndex}`}>
                  {columns.map((column) => (
                    <td key={column.key} className="px-4 py-3.5">
                      <div className="h-4 w-3/4 animate-pulse rounded bg-elevated" />
                    </td>
                  ))}
                  {actions && (
                    <td className="px-4 py-3.5">
                      <div className="ml-auto h-4 w-20 animate-pulse rounded bg-elevated" />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-subtle bg-surface px-6 py-12 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-elevated text-ink-secondary">
          <Inbox className="h-5 w-5" aria-hidden="true" />
        </div>
        <h3 className="mt-3 text-sm font-semibold text-ink-primary">
          {emptyTitle}
        </h3>
        <p className="mt-1 max-w-md text-xs text-ink-secondary">
          {emptyDescription}
        </p>
        {emptyAction && <div className="mt-4">{emptyAction}</div>}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-subtle bg-surface">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-subtle bg-elevated/70">
              {columns.map((column) => (
                <th
                  key={column.key}
                  className={`px-4 py-3 text-xs font-semibold uppercase tracking-wider text-ink-secondary ${
                    ALIGN_CLASSES[column.align ?? 'left']
                  } ${column.headerClassName ?? ''}`}
                >
                  {column.header}
                </th>
              ))}
              {actions && (
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                  {actionsHeader}
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-subtle">
            {data.map((row) => {
              const handleRowKeyDown = (
                event: KeyboardEvent<HTMLTableRowElement>,
              ) => {
                if (!onRowClick || event.target !== event.currentTarget) {
                  return;
                }

                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onRowClick(row);
                }
              };

              return (
                <tr
                  key={rowKey(row)}
                  tabIndex={onRowClick ? 0 : undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={onRowClick ? handleRowKeyDown : undefined}
                  className={`transition-colors ${
                    onRowClick
                      ? 'cursor-pointer hover:bg-elevated/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/60'
                      : 'hover:bg-elevated/45'
                  }`}
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={`px-4 py-3.5 text-ink-primary ${
                        ALIGN_CLASSES[column.align ?? 'left']
                      } ${column.cellClassName ?? ''}`}
                    >
                      {column.render(row)}
                    </td>
                  ))}
                  {actions && (
                    <td
                      className="px-4 py-3.5 text-right"
                      onClick={(event) => event.stopPropagation()}
                    >
                      {actions(row)}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
