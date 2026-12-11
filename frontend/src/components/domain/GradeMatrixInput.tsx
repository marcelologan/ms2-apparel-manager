import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import { Badge, Button, Input } from '../ui';
import {
  createEmptyGradeRow,
  GradeMatrixRow,
  GradeMatrixValidation,
} from './grade-matrix';

export interface GradeMatrixInputProps {
  rows: readonly GradeMatrixRow[];
  onChange: (nextRows: GradeMatrixRow[]) => void;
  validation: GradeMatrixValidation;
  showValidationErrors?: boolean;
  disabled?: boolean;
}

export function GradeMatrixInput({
  rows,
  onChange,
  validation,
  showValidationErrors = false,
  disabled = false,
}: GradeMatrixInputProps) {
  const handleAddRow = () => {
    onChange([...rows, createEmptyGradeRow()]);
  };

  const handleRemoveRow = (rowId: string) => {
    if (rows.length <= 1) {
      return;
    }
    onChange(rows.filter((row) => row.id !== rowId));
  };

  const handleUpdateRow = (
    rowId: string,
    field: 'color' | 'size' | 'quantity',
    value: string,
  ) => {
    onChange(
      rows.map((row) => {
        if (row.id !== rowId) {
          return row;
        }
        return {
          ...row,
          [field]: field === 'size' ? value.toUpperCase() : value,
        };
      }),
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-medium tracking-wide text-ink-secondary">
            Grade (Cor × Tamanho × Quantidade)
            <span className="ml-1 text-status-danger" aria-hidden="true">
              *
            </span>
          </span>
          <p className="mt-0.5 text-[11px] text-ink-secondary">
            Cada combinação de cor e tamanho deve ser única e ter quantidade
            maior que zero.
          </p>
        </div>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={handleAddRow}
          disabled={disabled}
          leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Adicionar linha
        </Button>
      </div>

      {validation.hasDuplicates && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-status-danger/40 bg-status-danger/10 px-3 py-2.5 text-xs text-status-danger"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <span>
            Existem combinações duplicadas de <strong>Cor × Tamanho</strong> na
            grade. Remova ou ajuste os pares repetidos antes de emitir a OP.
          </span>
        </div>
      )}

      <div className="space-y-2.5">
        {rows.map((row, index) => {
          const rowError = validation.rowErrors.get(row.id);
          const isDuplicate = Boolean(rowError?.isDuplicate);

          return (
            <div
              key={row.id}
              className={`rounded-lg border p-3 transition-colors ${
                isDuplicate
                  ? 'border-status-danger/60 bg-status-danger/10'
                  : 'border-subtle bg-elevated/40'
              }`}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1.5fr_1fr_1fr_auto] sm:items-start">
                <Input
                  label={index === 0 ? 'Cor' : undefined}
                  aria-label={`Cor do item ${index + 1}`}
                  placeholder="Ex.: Preto"
                  value={row.color}
                  onChange={(event) =>
                    handleUpdateRow(row.id, 'color', event.target.value)
                  }
                  error={
                    isDuplicate || showValidationErrors
                      ? rowError?.color
                      : undefined
                  }
                  disabled={disabled}
                  required
                />

                <Input
                  label={index === 0 ? 'Tamanho' : undefined}
                  aria-label={`Tamanho do item ${index + 1}`}
                  placeholder="Ex.: M"
                  mono
                  value={row.size}
                  onChange={(event) =>
                    handleUpdateRow(row.id, 'size', event.target.value)
                  }
                  error={
                    isDuplicate || showValidationErrors
                      ? rowError?.size
                      : undefined
                  }
                  disabled={disabled}
                  required
                />

                <Input
                  label={index === 0 ? 'Quantidade' : undefined}
                  aria-label={`Quantidade do item ${index + 1}`}
                  type="number"
                  min={1}
                  step={1}
                  inputMode="numeric"
                  placeholder="0"
                  mono
                  value={row.quantity}
                  onChange={(event) =>
                    handleUpdateRow(row.id, 'quantity', event.target.value)
                  }
                  error={showValidationErrors ? rowError?.quantity : undefined}
                  disabled={disabled}
                  required
                />

                <div className={index === 0 ? 'sm:pt-5.5' : ''}>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveRow(row.id)}
                    disabled={disabled || rows.length <= 1}
                    aria-label={`Remover linha ${index + 1}`}
                    className="h-10 w-full px-2.5 text-ink-secondary hover:text-status-danger sm:w-auto"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-subtle bg-elevated/70 px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs text-ink-secondary">
          <span>Variações na grade:</span>
          <Badge variant="neutral" mono>
            {rows.length} {rows.length === 1 ? 'item' : 'itens'}
          </Badge>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-ink-secondary">
            Total planejado:
          </span>
          <span className="font-mono text-base font-semibold tabular-nums text-brand">
            {validation.plannedTotal.toLocaleString('pt-BR')} pçs
          </span>
        </div>
      </div>
    </div>
  );
}
