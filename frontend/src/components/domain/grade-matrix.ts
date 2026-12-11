import { CreateOrderItemRequest } from '../../types/order';

export interface GradeMatrixRow {
  id: string;
  color: string;
  size: string;
  quantity: string;
}

export interface GradeMatrixRowError {
  color?: string;
  size?: string;
  quantity?: string;
  isDuplicate: boolean;
}

export interface GradeMatrixValidation {
  isValid: boolean;
  plannedTotal: number;
  hasDuplicates: boolean;
  hasInvalidQuantity: boolean;
  hasEmptyRows: boolean;
  duplicateRowIds: ReadonlySet<string>;
  rowErrors: ReadonlyMap<string, GradeMatrixRowError>;
}

const MAX_ITEM_QUANTITY = 1_000_000;
let rowCounter = 0;

export function createEmptyGradeRow(): GradeMatrixRow {
  rowCounter += 1;
  return {
    id: `grade-row-${rowCounter}`,
    color: '',
    size: '',
    quantity: '',
  };
}

function parsePositiveInteger(rawValue: string): number | null {
  const trimmed = rawValue.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }

  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed <= 0 || parsed > MAX_ITEM_QUANTITY) {
    return null;
  }

  return parsed;
}

export function validateGradeMatrix(
  rows: readonly GradeMatrixRow[],
): GradeMatrixValidation {
  const combinationGroups = new Map<string, string[]>();
  const duplicateRowIds = new Set<string>();
  const rowErrors = new Map<string, GradeMatrixRowError>();

  let plannedTotal = 0;
  let hasInvalidQuantity = false;
  let hasEmptyRows = false;

  for (const row of rows) {
    const trimmedColor = row.color.trim();
    const normalizedSize = row.size.trim().toUpperCase();

    if (trimmedColor.length > 0 && normalizedSize.length > 0) {
      const key = `${trimmedColor.toLowerCase()}::${normalizedSize}`;
      const existing = combinationGroups.get(key) ?? [];
      existing.push(row.id);
      combinationGroups.set(key, existing);
    }
  }

  for (const ids of combinationGroups.values()) {
    if (ids.length > 1) {
      for (const id of ids) {
        duplicateRowIds.add(id);
      }
    }
  }

  for (const row of rows) {
    const trimmedColor = row.color.trim();
    const normalizedSize = row.size.trim().toUpperCase();
    const parsedQty = parsePositiveInteger(row.quantity);
    const isDuplicate = duplicateRowIds.has(row.id);

    const rowError: GradeMatrixRowError = {
      isDuplicate,
    };

    if (trimmedColor.length === 0) {
      rowError.color = 'Informe a cor.';
      hasEmptyRows = true;
    } else if (trimmedColor.length > 60) {
      rowError.color = 'Máximo de 60 caracteres.';
      hasEmptyRows = true;
    }

    if (normalizedSize.length === 0) {
      rowError.size = 'Informe o tamanho.';
      hasEmptyRows = true;
    } else if (normalizedSize.length > 20) {
      rowError.size = 'Máximo de 20 caracteres.';
      hasEmptyRows = true;
    }

    if (parsedQty === null) {
      rowError.quantity = `Informe um inteiro > 0 (até ${MAX_ITEM_QUANTITY}).`;
      hasInvalidQuantity = true;
    } else {
      plannedTotal += parsedQty;
    }

    if (isDuplicate) {
      rowError.color = rowError.color ?? 'Combinação cor × tamanho duplicada.';
      rowError.size = rowError.size ?? 'Duplicado.';
    }

    rowErrors.set(row.id, rowError);
  }

  const hasDuplicates = duplicateRowIds.size > 0;
  const isValid =
    rows.length > 0 && !hasDuplicates && !hasInvalidQuantity && !hasEmptyRows;

  return {
    isValid,
    plannedTotal,
    hasDuplicates,
    hasInvalidQuantity,
    hasEmptyRows,
    duplicateRowIds,
    rowErrors,
  };
}

export function toCreateOrderItems(
  rows: readonly GradeMatrixRow[],
): CreateOrderItemRequest[] {
  return rows.map((row) => ({
    color: row.color.trim(),
    size: row.size.trim().toUpperCase(),
    quantity: Number.parseInt(row.quantity.trim(), 10),
  }));
}
