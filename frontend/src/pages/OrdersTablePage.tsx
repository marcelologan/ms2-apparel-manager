import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Plus, RotateCw, Search } from 'lucide-react';
import {
  createEmptyGradeRow,
  GradeMatrixInput,
  GradeMatrixRow,
  OrderDetailDrawer,
  StageBadge,
  toCreateOrderItems,
  validateGradeMatrix,
} from '../components/domain';
import {
  Badge,
  Button,
  DataTable,
  DataTableColumn,
  Input,
  Modal,
  Select,
  SelectOption,
  Textarea,
} from '../components/ui';
import { useAuth } from '../contexts/auth-context';
import { useToast } from '../contexts/toast-context';
import { ApiError } from '../services/api';
import { orderService } from '../services/order.service';
import { referenceService } from '../services/reference.service';
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  OrderStatus,
  ProductionOrder,
} from '../types/order';
import { ProductReference } from '../types/reference';

type StatusFilter = 'all' | OrderStatus;
type OverdueFilter = 'all' | 'overdue' | 'onTime';

interface OrderFormErrors {
  referenceId?: string;
  dueDate?: string;
  notes?: string;
}

const STATUS_FILTER_OPTIONS: readonly SelectOption[] = [
  { value: 'all', label: 'Todas as etapas' },
  ...ORDER_STATUSES.map((status) => ({
    value: status,
    label: ORDER_STATUS_LABELS[status],
  })),
];

const OVERDUE_FILTER_OPTIONS: readonly SelectOption[] = [
  { value: 'all', label: 'Todos os prazos' },
  { value: 'overdue', label: 'Apenas atrasadas' },
  { value: 'onTime', label: 'No prazo / encerradas' },
];

function formatDateOnly(dateString: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString.trim());
  if (!match) {
    return '—';
  }

  return `${match[3]}/${match[2]}/${match[1]}`;
}

function formatDateTimeShort(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
  }).format(date);
}

function isValidDateString(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) {
    return false;
  }

  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function OrdersTablePage() {
  const { token, user: currentUser, logout } = useAuth();
  const { showToast } = useToast();

  const [orders, setOrders] = useState<ProductionOrder[]>([]);
  const [filterReferences, setFilterReferences] = useState<ProductReference[]>(
    [],
  );
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [referenceFilter, setReferenceFilter] = useState<string>('all');
  const [overdueFilter, setOverdueFilter] = useState<OverdueFilter>('all');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [activeReferences, setActiveReferences] = useState<ProductReference[]>(
    [],
  );
  const [isLoadingActiveReferences, setIsLoadingActiveReferences] =
    useState<boolean>(false);
  const [activeReferencesError, setActiveReferencesError] = useState<
    string | null
  >(null);

  const [selectedReferenceId, setSelectedReferenceId] = useState<string>('');
  const [dueDate, setDueDate] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [gradeRows, setGradeRows] = useState<GradeMatrixRow[]>(() => [
    createEmptyGradeRow(),
  ]);
  const [showGradeErrors, setShowGradeErrors] = useState<boolean>(false);
  const [formErrors, setFormErrors] = useState<OrderFormErrors>({});
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const canCreateOrder =
    currentUser?.role === 'ADMIN' || currentUser?.role === 'PCP';
  const isSupervisor = currentUser?.role === 'SUPERVISOR';

  const gradeValidation = useMemo(
    () => validateGradeMatrix(gradeRows),
    [gradeRows],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);

    return () => {
      window.clearTimeout(timer);
    };
  }, [searchInput]);

  const handleApiFailure = useCallback(
    (error: unknown, fallbackMessage: string): string => {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          showToast({
            type: 'error',
            title: 'Sessão expirada',
            message: 'Faça login novamente para continuar.',
          });
          logout();
        }
        return error.message;
      }

      return fallbackMessage;
    },
    [logout, showToast],
  );

  const loadFilterReferences = useCallback(
    async (signal?: AbortSignal) => {
      if (!token) {
        return;
      }

      try {
        const list = await referenceService.list(token, {}, signal);
        setFilterReferences(list);
      } catch (error: unknown) {
        if (signal?.aborted) {
          return;
        }
        handleApiFailure(
          error,
          'Não foi possível carregar referências para o filtro.',
        );
      }
    },
    [token, handleApiFailure],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadFilterReferences(controller.signal);

    return () => {
      controller.abort();
    };
  }, [loadFilterReferences]);

  const loadOrders = useCallback(
    async (signal?: AbortSignal) => {
      if (!token) {
        return;
      }

      setIsLoading(true);
      setErrorMessage(null);

      try {
        const parsedReferenceId =
          referenceFilter === 'all'
            ? undefined
            : Number.parseInt(referenceFilter, 10);

        const overdueParam =
          overdueFilter === 'all' ? undefined : overdueFilter === 'overdue';

        const list = await orderService.list(
          token,
          {
            status:
              !isSupervisor && statusFilter !== 'all'
                ? statusFilter
                : undefined,
            referenceId:
              parsedReferenceId !== undefined &&
              Number.isSafeInteger(parsedReferenceId)
                ? parsedReferenceId
                : undefined,
            overdue: overdueParam,
            search: debouncedSearch || undefined,
          },
          signal,
        );
        setOrders(list);
      } catch (error: unknown) {
        if (signal?.aborted) {
          return;
        }
        const message = handleApiFailure(
          error,
          'Não foi possível carregar as Ordens de Produção.',
        );
        setErrorMessage(message);
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [
      token,
      isSupervisor,
      statusFilter,
      referenceFilter,
      overdueFilter,
      debouncedSearch,
      handleApiFailure,
    ],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadOrders(controller.signal);

    return () => {
      controller.abort();
    };
  }, [loadOrders]);

  const loadActiveReferences = useCallback(
    async (signal?: AbortSignal) => {
      if (!token) {
        return;
      }

      setIsLoadingActiveReferences(true);
      setActiveReferencesError(null);

      try {
        const activeList = await referenceService.list(
          token,
          { isActive: true },
          signal,
        );
        setActiveReferences(activeList);
      } catch (error: unknown) {
        if (signal?.aborted) {
          return;
        }
        const message = handleApiFailure(
          error,
          'Não foi possível carregar as referências ativas.',
        );
        setActiveReferencesError(message);
      } finally {
        if (!signal?.aborted) {
          setIsLoadingActiveReferences(false);
        }
      }
    },
    [token, handleApiFailure],
  );

  const openCreateModal = () => {
    setSelectedReferenceId('');
    setDueDate('');
    setNotes('');
    setGradeRows([createEmptyGradeRow()]);
    setShowGradeErrors(false);
    setFormErrors({});
    setIsModalOpen(true);
    void loadActiveReferences();
  };

  const closeModal = () => {
    if (isSaving) {
      return;
    }
    setIsModalOpen(false);
    setFormErrors({});
    setShowGradeErrors(false);
  };

  const validateOrderForm = (): {
    isValid: boolean;
    referenceId: number | null;
  } => {
    const errors: OrderFormErrors = {};
    const parsedRefId = Number.parseInt(selectedReferenceId, 10);

    if (
      !selectedReferenceId ||
      !Number.isSafeInteger(parsedRefId) ||
      parsedRefId <= 0
    ) {
      errors.referenceId = 'Selecione uma referência ativa.';
    }

    if (!dueDate.trim()) {
      errors.dueDate = 'Informe o prazo de entrega.';
    } else if (!isValidDateString(dueDate)) {
      errors.dueDate = 'Informe uma data válida.';
    }

    if (notes.trim().length > 5000) {
      errors.notes = 'Observações iniciais devem ter no máximo 5000 caracteres.';
    }

    setFormErrors(errors);

    return {
      isValid: Object.keys(errors).length === 0 && gradeValidation.isValid,
      referenceId: Number.isSafeInteger(parsedRefId) ? parsedRefId : null,
    };
  };

  const handleSubmitOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token || isSaving) {
      return;
    }

    setShowGradeErrors(true);
    const { isValid, referenceId } = validateOrderForm();
    if (!isValid || referenceId === null) {
      return;
    }

    setIsSaving(true);
    const trimmedNotes = notes.trim();

    try {
      const created = await orderService.create(token, {
        referenceId,
        dueDate: dueDate.trim(),
        notes: trimmedNotes ? trimmedNotes : null,
        items: toCreateOrderItems(gradeRows),
      });

      showToast({
        type: 'success',
        title: 'Ordem de Produção emitida',
        message: `${created.orderCode} criada com ${created.plannedTotal.toLocaleString('pt-BR')} peças planejadas.`,
      });

      setIsModalOpen(false);
      await loadOrders();
    } catch (error: unknown) {
      const message = handleApiFailure(
        error,
        'Não foi possível emitir a Ordem de Produção.',
      );

      if (
        error instanceof ApiError &&
        (error.code === 'REFERENCE_INACTIVE' ||
          error.code === 'REFERENCE_NOT_FOUND')
      ) {
        setFormErrors((prev) => ({
          ...prev,
          referenceId: error.message,
        }));
      }

      showToast({
        type: 'error',
        title: 'Erro ao emitir OP',
        message,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const referenceFilterOptions: readonly SelectOption[] = useMemo(
    () => [
      { value: 'all', label: 'Todas as referências' },
      ...filterReferences.map((ref) => ({
        value: String(ref.id),
        label: ref.isActive
          ? `${ref.code} — ${ref.name}`
          : `${ref.code} — ${ref.name} (Inativa)`,
      })),
    ],
    [filterReferences],
  );

  const activeReferenceOptions: readonly SelectOption[] = useMemo(
    () =>
      activeReferences.map((ref) => ({
        value: String(ref.id),
        label: `${ref.code} — ${ref.name} (${ref.category})`,
      })),
    [activeReferences],
  );

  const columns: readonly DataTableColumn<ProductionOrder>[] = [
    {
      key: 'orderCode',
      header: 'Código OP',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-brand">
          {row.orderCode}
        </span>
      ),
    },
    {
      key: 'reference',
      header: 'Referência',
      render: (row) => (
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-medium text-ink-primary">
              {row.reference.code}
            </span>
            <span className="text-xs text-ink-secondary">
              {row.reference.category}
            </span>
          </div>
          <p className="max-w-xs truncate text-xs text-ink-secondary">
            {row.reference.name}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Etapa',
      render: (row) => <StageBadge status={row.status} />,
    },
    {
      key: 'plannedTotal',
      header: 'Planejado',
      align: 'right',
      render: (row) => (
        <span className="font-mono text-xs font-medium tabular-nums text-ink-primary">
          {row.plannedTotal.toLocaleString('pt-BR')} pçs
        </span>
      ),
    },
    {
      key: 'dueDate',
      header: 'Prazo',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`font-mono text-xs tabular-nums ${
              row.isOverdue
                ? 'font-semibold text-status-danger'
                : 'text-ink-primary'
            }`}
          >
            {formatDateOnly(row.dueDate)}
          </span>
          {row.isOverdue && <Badge variant="danger">Atrasada</Badge>}
        </div>
      ),
    },
    {
      key: 'createdAt',
      header: 'Emissão',
      render: (row) => (
        <span className="font-mono text-xs text-ink-secondary">
          {formatDateTimeShort(row.createdAt)}
        </span>
      ),
    },
  ];

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    (!isSupervisor && statusFilter !== 'all') ||
    referenceFilter !== 'all' ||
    overdueFilter !== 'all';

  const resetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('all');
    setReferenceFilter('all');
    setOverdueFilter('all');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-ink-primary">
              Ordens de Produção
            </h1>
            {isSupervisor && currentUser?.sector && (
              <StageBadge status={currentUser.sector} />
            )}
          </div>
          <p className="mt-1 text-sm text-ink-secondary">
            {isSupervisor
              ? 'Fila de Ordens de Produção atualmente alocadas no seu setor (RN02).'
              : 'Emissão de OPs com grade cor × tamanho e acompanhamento tabular por etapa e prazo (RF04 / RF05).'}
          </p>
        </div>

        {canCreateOrder && (
          <Button
            variant="primary"
            onClick={openCreateModal}
            leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
          >
            Nova OP
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-subtle bg-surface p-3.5">
        <div className="relative min-w-56 flex-1">
          <Input
            aria-label="Buscar OPs por código ou referência"
            placeholder="Buscar código da OP, SKU ou modelo..."
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            className="pl-9"
          />
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary"
            aria-hidden="true"
          />
        </div>

        {!isSupervisor && (
          <div className="w-full sm:w-48">
            <Select
              aria-label="Filtrar por etapa"
              options={STATUS_FILTER_OPTIONS}
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as StatusFilter)
              }
            />
          </div>
        )}

        <div className="w-full sm:w-60">
          <Select
            aria-label="Filtrar por referência"
            options={referenceFilterOptions}
            value={referenceFilter}
            onChange={(event) => setReferenceFilter(event.target.value)}
          />
        </div>

        <div className="w-full sm:w-48">
          <Select
            aria-label="Filtrar por prazo"
            options={OVERDUE_FILTER_OPTIONS}
            value={overdueFilter}
            onChange={(event) =>
              setOverdueFilter(event.target.value as OverdueFilter)
            }
          />
        </div>

        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={resetFilters}>
            Limpar filtros
          </Button>
        )}
      </div>

      <DataTable<ProductionOrder>
        columns={columns}
        data={orders}
        rowKey={(row) => row.id}
        onRowClick={(row) => setSelectedOrderId(row.id)}
        isLoading={isLoading}
        error={errorMessage}
        onRetry={() => {
          void loadOrders();
        }}
        emptyTitle="Nenhuma Ordem de Produção encontrada"
        emptyDescription={
          hasActiveFilters
            ? 'Nenhuma OP corresponde aos filtros selecionados.'
            : isSupervisor
              ? 'Não há Ordens de Produção na etapa do seu setor no momento.'
              : 'Emita a primeira Ordem de Produção para iniciar o planejamento.'
        }
        emptyAction={
          hasActiveFilters ? (
            <Button variant="secondary" size="sm" onClick={resetFilters}>
              Limpar filtros
            </Button>
          ) : canCreateOrder ? (
            <Button variant="secondary" size="sm" onClick={openCreateModal}>
              Emitir primeira OP
            </Button>
          ) : undefined
        }
      />

      {canCreateOrder && (
        <Modal
          isOpen={isModalOpen}
          onClose={closeModal}
          title="Nova Ordem de Produção"
          description="Selecione uma referência ativa, defina o prazo e preencha a grade de cores e tamanhos."
          size="lg"
          footer={
            <>
              <Button
                variant="ghost"
                onClick={closeModal}
                disabled={isSaving}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                form="create-order-form"
                variant="primary"
                isLoading={isSaving}
                disabled={
                  isSaving ||
                  isLoadingActiveReferences ||
                  activeReferences.length === 0 ||
                  !gradeValidation.isValid
                }
              >
                Emitir OP
              </Button>
            </>
          }
        >
          <form
            id="create-order-form"
            onSubmit={handleSubmitOrder}
            className="space-y-5"
            noValidate
          >
            {activeReferencesError && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-danger/40 bg-status-danger/10 px-3.5 py-2.5 text-xs text-status-danger"
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{activeReferencesError}</span>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    void loadActiveReferences();
                  }}
                  leftIcon={<RotateCw className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  Tentar novamente
                </Button>
              </div>
            )}

            {!isLoadingActiveReferences &&
              !activeReferencesError &&
              activeReferences.length === 0 && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-status-warning/40 bg-status-warning/10 px-3.5 py-2.5 text-xs text-status-warning"
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    Nenhuma referência ativa encontrada. Cadastre ou reative uma
                    referência antes de emitir uma Ordem de Produção (RN04).
                  </span>
                </div>
              )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Referência / Modelo"
                placeholder={
                  isLoadingActiveReferences
                    ? 'Carregando referências ativas...'
                    : 'Selecione uma referência ativa'
                }
                options={activeReferenceOptions}
                value={selectedReferenceId}
                onChange={(event) => {
                  setSelectedReferenceId(event.target.value);
                  setFormErrors((prev) => ({
                    ...prev,
                    referenceId: undefined,
                  }));
                }}
                error={formErrors.referenceId}
                disabled={
                  isSaving ||
                  isLoadingActiveReferences ||
                  activeReferences.length === 0
                }
                required
              />

              <Input
                label="Prazo de entrega"
                type="date"
                mono
                value={dueDate}
                onChange={(event) => {
                  setDueDate(event.target.value);
                  setFormErrors((prev) => ({ ...prev, dueDate: undefined }));
                }}
                error={formErrors.dueDate}
                disabled={isSaving}
                required
              />
            </div>

            <GradeMatrixInput
              rows={gradeRows}
              onChange={(nextRows) => {
                setGradeRows(nextRows);
              }}
              validation={gradeValidation}
              showValidationErrors={showGradeErrors}
              disabled={isSaving}
            />

            <Textarea
              label="Observações iniciais"
              placeholder="Instruções de corte, observações de lote ou prioridade..."
              rows={3}
              value={notes}
              onChange={(event) => {
                setNotes(event.target.value);
                setFormErrors((prev) => ({ ...prev, notes: undefined }));
              }}
              error={formErrors.notes}
              disabled={isSaving}
            />
          </form>
        </Modal>
      )}

      <OrderDetailDrawer
        orderId={selectedOrderId}
        onClose={() => setSelectedOrderId(null)}
        onOrderDeleted={() => {
          setSelectedOrderId(null);
          void loadOrders();
        }}
        onOrderChanged={() => {
          void loadOrders();
        }}
      />
    </div>
  );
}
