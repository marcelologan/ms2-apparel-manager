import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Kanban,
  RotateCw,
  Search,
} from 'lucide-react';
import {
  getValidReworkTargets,
  getVisibleKanbanStages,
  MIN_REWORK_REASON_LENGTH,
  OrderDetailDrawer,
  OrderKanbanBoard,
  StageBadge,
} from '../components/domain';
import {
  Badge,
  Button,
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
  ORDER_STATUS_LABELS,
  OrderStatus,
  ProductionOrder,
} from '../types/order';
import { ProductReference } from '../types/reference';

type OverdueFilter = 'all' | 'overdue' | 'onTime';

interface ReworkFormErrors {
  targetStatus?: string;
  reason?: string;
}

interface QualityFormErrors {
  approvedQty?: string;
  secondQualityQty?: string;
  lossQty?: string;
  reason?: string;
  sum?: string;
}

const OVERDUE_FILTER_OPTIONS: readonly SelectOption[] = [
  { value: 'all', label: 'Todos os prazos' },
  { value: 'overdue', label: 'Apenas atrasadas' },
  { value: 'onTime', label: 'No prazo / encerradas' },
];

function parseNonNegativeIntegerInput(rawValue: string): number | null {
  const trimmed = rawValue.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }

  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    return null;
  }

  return parsed;
}

export function KanbanPage() {
  const { token, user: currentUser, logout } = useAuth();
  const { showToast } = useToast();

  const [orders, setOrders] = useState<ProductionOrder[]>([]);
  const [filterReferences, setFilterReferences] = useState<ProductReference[]>(
    [],
  );
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [referenceFilter, setReferenceFilter] = useState<string>('all');
  const [overdueFilter, setOverdueFilter] = useState<OverdueFilter>('all');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [movingOrderId, setMovingOrderId] = useState<number | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);

  // Modal de Retrocesso / Retrabalho (RN06)
  const [reworkOrder, setReworkOrder] = useState<ProductionOrder | null>(null);
  const [reworkTargetStatus, setReworkTargetStatus] = useState<string>('');
  const [reworkReason, setReworkReason] = useState<string>('');
  const [reworkErrors, setReworkErrors] = useState<ReworkFormErrors>({});

  // Modal de Fechamento na Qualidade (RN07)
  const [closureOrder, setClosureOrder] = useState<ProductionOrder | null>(
    null,
  );
  const [approvedQtyInput, setApprovedQtyInput] = useState<string>('');
  const [secondQualityQtyInput, setSecondQualityQtyInput] =
    useState<string>('0');
  const [lossQtyInput, setLossQtyInput] = useState<string>('0');
  const [closureReasonInput, setClosureReasonInput] = useState<string>('');
  const [closureErrors, setClosureErrors] = useState<QualityFormErrors>({});

  const isSupervisor = currentUser?.role === 'SUPERVISOR';
  const visibleStages = useMemo(
    () => getVisibleKanbanStages(currentUser?.role, currentUser?.sector),
    [currentUser?.role, currentUser?.sector],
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
          'Não foi possível carregar o Kanban de Ordens de Produção.',
        );
        setErrorMessage(message);
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [token, referenceFilter, overdueFilter, debouncedSearch, handleApiFailure],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadOrders(controller.signal);

    return () => {
      controller.abort();
    };
  }, [loadOrders]);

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

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    referenceFilter !== 'all' ||
    overdueFilter !== 'all';

  const resetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setReferenceFilter('all');
    setOverdueFilter('all');
  };

  const handleAdvanceOrder = async (
    order: ProductionOrder,
    nextStage: OrderStatus,
  ) => {
    if (!token || movingOrderId !== null) {
      return;
    }

    setMovingOrderId(order.id);
    try {
      const updated = await orderService.transitionStage(token, order.id, {
        targetStatus: nextStage,
      });

      showToast({
        type: 'success',
        title: 'Etapa atualizada',
        message: `${updated.orderCode} movida para ${ORDER_STATUS_LABELS[updated.status]}.`,
      });

      await loadOrders();
    } catch (error: unknown) {
      const message = handleApiFailure(
        error,
        'Não foi possível avançar a Ordem de Produção.',
      );
      showToast({
        type: 'error',
        title: 'Erro ao movimentar OP',
        message,
      });
    } finally {
      setMovingOrderId(null);
    }
  };

  const openReworkModal = (order: ProductionOrder) => {
    if (movingOrderId !== null) {
      return;
    }

    const targets = getValidReworkTargets(order.status);
    setReworkOrder(order);
    setReworkTargetStatus(targets.length === 1 ? targets[0] : '');
    setReworkReason('');
    setReworkErrors({});
  };

  const closeReworkModal = () => {
    if (movingOrderId !== null) {
      return;
    }
    setReworkOrder(null);
    setReworkTargetStatus('');
    setReworkReason('');
    setReworkErrors({});
  };

  const reworkTargetOptions: readonly SelectOption[] = useMemo(() => {
    if (!reworkOrder) {
      return [];
    }

    return getValidReworkTargets(reworkOrder.status).map((stage) => ({
      value: stage,
      label: ORDER_STATUS_LABELS[stage],
    }));
  }, [reworkOrder]);

  const trimmedReworkReason = reworkReason.trim();
  const isReworkValid =
    Boolean(reworkOrder) &&
    Boolean(reworkTargetStatus) &&
    trimmedReworkReason.length >= MIN_REWORK_REASON_LENGTH;

  const handleSubmitRework = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token || !reworkOrder || movingOrderId !== null) {
      return;
    }

    const errors: ReworkFormErrors = {};
    if (!reworkTargetStatus) {
      errors.targetStatus = 'Selecione a etapa anterior de destino.';
    }
    if (trimmedReworkReason.length < MIN_REWORK_REASON_LENGTH) {
      errors.reason = `Informe uma justificativa com pelo menos ${MIN_REWORK_REASON_LENGTH} caracteres.`;
    }

    setReworkErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setMovingOrderId(reworkOrder.id);
    try {
      const updated = await orderService.transitionStage(
        token,
        reworkOrder.id,
        {
          targetStatus: reworkTargetStatus as OrderStatus,
          reason: trimmedReworkReason,
        },
      );

      showToast({
        type: 'warning',
        title: 'Retrabalho registrado',
        message: `${updated.orderCode} retornou para ${ORDER_STATUS_LABELS[updated.status]}.`,
      });

      setReworkOrder(null);
      await loadOrders();
    } catch (error: unknown) {
      const message = handleApiFailure(
        error,
        'Não foi possível registrar o retrocesso por retrabalho.',
      );
      showToast({
        type: 'error',
        title: 'Erro ao registrar retrabalho',
        message,
      });
    } finally {
      setMovingOrderId(null);
    }
  };

  const openQualityClosureModal = (order: ProductionOrder) => {
    if (movingOrderId !== null) {
      return;
    }

    setClosureOrder(order);
    setApprovedQtyInput('');
    setSecondQualityQtyInput('0');
    setLossQtyInput('0');
    setClosureReasonInput('');
    setClosureErrors({});
  };

  const closeQualityClosureModal = () => {
    if (movingOrderId !== null) {
      return;
    }

    setClosureOrder(null);
    setApprovedQtyInput('');
    setSecondQualityQtyInput('0');
    setLossQtyInput('0');
    setClosureReasonInput('');
    setClosureErrors({});
  };

  const closureCalculation = useMemo(() => {
    const approved = parseNonNegativeIntegerInput(approvedQtyInput);
    const secondQuality = parseNonNegativeIntegerInput(secondQualityQtyInput);
    const loss = parseNonNegativeIntegerInput(lossQtyInput);

    const hasValidIntegers =
      approved !== null && secondQuality !== null && loss !== null;

    const currentSum =
      (approved ?? 0) + (secondQuality ?? 0) + (loss ?? 0);
    const plannedTotal = closureOrder?.plannedTotal ?? 0;
    const diff = currentSum - plannedTotal;
    const matchesPlanned =
      closureOrder !== null && hasValidIntegers && currentSum === plannedTotal;

    return {
      approved,
      secondQuality,
      loss,
      hasValidIntegers,
      currentSum,
      plannedTotal,
      diff,
      matchesPlanned,
    };
  }, [
    approvedQtyInput,
    secondQualityQtyInput,
    lossQtyInput,
    closureOrder,
  ]);

  const handleSubmitQualityClosure = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (!token || !closureOrder || movingOrderId !== null) {
      return;
    }

    const errors: QualityFormErrors = {};
    if (closureCalculation.approved === null) {
      errors.approvedQty = 'Informe um inteiro maior ou igual a zero.';
    }
    if (closureCalculation.secondQuality === null) {
      errors.secondQualityQty = 'Informe um inteiro maior ou igual a zero.';
    }
    if (closureCalculation.loss === null) {
      errors.lossQty = 'Informe um inteiro maior ou igual a zero.';
    }
    if (closureReasonInput.trim().length > 2000) {
      errors.reason = 'Observação deve ter no máximo 2000 caracteres.';
    }
    if (
      closureCalculation.hasValidIntegers &&
      closureCalculation.currentSum !== closureOrder.plannedTotal
    ) {
      errors.sum = `A soma (${closureCalculation.currentSum}) deve ser igual ao planejado (${closureOrder.plannedTotal}).`;
    }

    setClosureErrors(errors);
    if (
      Object.keys(errors).length > 0 ||
      closureCalculation.approved === null ||
      closureCalculation.secondQuality === null ||
      closureCalculation.loss === null
    ) {
      return;
    }

    setMovingOrderId(closureOrder.id);
    const trimmedClosureReason = closureReasonInput.trim();

    try {
      const updated = await orderService.transitionStage(
        token,
        closureOrder.id,
        {
          targetStatus: 'EXPEDICAO',
          approvedQty: closureCalculation.approved,
          secondQualityQty: closureCalculation.secondQuality,
          lossQty: closureCalculation.loss,
          reason: trimmedClosureReason ? trimmedClosureReason : undefined,
        },
      );

      showToast({
        type: 'success',
        title: 'Fechamento concluído',
        message: `${updated.orderCode} encerrada em Expedição.`,
      });

      setClosureOrder(null);
      await loadOrders();
    } catch (error: unknown) {
      const message = handleApiFailure(
        error,
        'Não foi possível concluir o fechamento na Qualidade.',
      );
      showToast({
        type: 'error',
        title: 'Erro no fechamento',
        message,
      });
    } finally {
      setMovingOrderId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-ink-primary">
              Kanban de Produção
            </h1>
            {isSupervisor && currentUser?.sector && (
              <StageBadge status={currentUser.sector} />
            )}
          </div>
          <p className="mt-1 text-sm text-ink-secondary">
            {isSupervisor
              ? 'Movimente as Ordens de Produção alocadas no seu setor (RN02 / RF07).'
              : 'Acompanhamento visual e movimentação de etapas da Ordem de Produção (RF05 / RF07 / RF08).'}
          </p>
        </div>

        <Button
          variant="secondary"
          onClick={() => {
            void loadOrders();
          }}
          disabled={isLoading || movingOrderId !== null}
          leftIcon={<RotateCw className="h-4 w-4" aria-hidden="true" />}
        >
          Atualizar
        </Button>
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

        <div className="w-full sm:w-64">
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

      {isLoading ? (
        <div
          className={
            visibleStages.length === 1
              ? 'w-full'
              : 'flex gap-4 overflow-x-auto pb-4'
          }
          aria-busy="true"
          aria-label="Carregando quadro Kanban"
        >
          {visibleStages.map((stage) => (
            <div
              key={stage}
              className={`rounded-xl border border-subtle bg-surface p-4 ${
                visibleStages.length === 1 ? 'w-full' : 'w-80 shrink-0'
              }`}
            >
              <div className="mb-4 flex items-center justify-between">
                <StageBadge status={stage} />
                <div className="h-4 w-14 animate-pulse rounded bg-elevated" />
              </div>
              <div className="space-y-3">
                <div className="h-32 animate-pulse rounded-lg bg-elevated" />
                <div className="h-32 animate-pulse rounded-lg bg-elevated" />
              </div>
            </div>
          ))}
        </div>
      ) : errorMessage ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-center gap-4 rounded-xl border border-status-danger/40 bg-surface px-6 py-12 text-center"
        >
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-status-danger/15 text-status-danger">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="max-w-md space-y-1">
            <p className="text-sm font-semibold text-ink-primary">
              Falha ao carregar o Kanban
            </p>
            <p className="text-xs text-ink-secondary">{errorMessage}</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void loadOrders();
            }}
            leftIcon={<RotateCw className="h-4 w-4" aria-hidden="true" />}
          >
            Tentar novamente
          </Button>
        </div>
      ) : orders.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-subtle bg-surface px-6 py-14 text-center">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-elevated text-ink-secondary">
            <Kanban className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="max-w-md space-y-1">
            <p className="text-sm font-semibold text-ink-primary">
              Nenhuma Ordem de Produção encontrada
            </p>
            <p className="text-xs text-ink-secondary">
              {hasActiveFilters
                ? 'Nenhuma OP corresponde aos filtros aplicados no Kanban.'
                : isSupervisor
                  ? 'Não há Ordens de Produção alocadas no seu setor no momento.'
                  : 'Emita uma Ordem de Produção na tela de Ordens de Produção para iniciar o fluxo no Kanban.'}
            </p>
          </div>
          {hasActiveFilters && (
            <Button variant="secondary" size="sm" onClick={resetFilters}>
              Limpar filtros
            </Button>
          )}
        </div>
      ) : (
        <OrderKanbanBoard
          orders={orders}
          userRole={currentUser?.role}
          userSector={currentUser?.sector}
          movingOrderId={movingOrderId}
          onSelectOrder={(order) => setSelectedOrderId(order.id)}
          onAdvanceOrder={(order, nextStage) => {
            void handleAdvanceOrder(order, nextStage);
          }}
          onRequestQualityClosure={openQualityClosureModal}
          onRequestRework={openReworkModal}
        />
      )}

      {/* Modal de Retrocesso / Retrabalho (RN06) */}
      <Modal
        isOpen={reworkOrder !== null}
        onClose={closeReworkModal}
        title="Registrar Retrabalho"
        description="Selecione a etapa produtiva anterior e informe o motivo do retrocesso (mínimo 10 caracteres)."
        size="md"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={closeReworkModal}
              disabled={movingOrderId !== null}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form="rework-order-form"
              variant="primary"
              isLoading={
                reworkOrder !== null && movingOrderId === reworkOrder.id
              }
              disabled={!isReworkValid || movingOrderId !== null}
            >
              Confirmar retrabalho
            </Button>
          </>
        }
      >
        {reworkOrder && (
          <form
            id="rework-order-form"
            onSubmit={handleSubmitRework}
            className="space-y-4"
            noValidate
          >
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-subtle bg-elevated px-3.5 py-2.5">
              <div>
                <p className="font-mono text-xs font-semibold text-brand">
                  {reworkOrder.orderCode}
                </p>
                <p className="text-xs text-ink-secondary">
                  {reworkOrder.reference.code} — {reworkOrder.reference.name}
                </p>
              </div>
              <StageBadge status={reworkOrder.status} />
            </div>

            <Select
              label="Etapa de destino (anterior)"
              placeholder={
                reworkTargetOptions.length > 1
                  ? 'Selecione a etapa para retorno'
                  : undefined
              }
              options={reworkTargetOptions}
              value={reworkTargetStatus}
              onChange={(event) => {
                setReworkTargetStatus(event.target.value);
                setReworkErrors((prev) => ({
                  ...prev,
                  targetStatus: undefined,
                }));
              }}
              error={reworkErrors.targetStatus}
              disabled={movingOrderId !== null}
              required
            />

            <div className="space-y-1.5">
              <Textarea
                label="Justificativa do retrabalho"
                placeholder="Descreva o defeito ou ajuste necessário para retorno da OP..."
                rows={4}
                value={reworkReason}
                onChange={(event) => {
                  setReworkReason(event.target.value);
                  setReworkErrors((prev) => ({ ...prev, reason: undefined }));
                }}
                error={reworkErrors.reason}
                disabled={movingOrderId !== null}
                required
              />
              <p
                className={`font-mono text-[11px] tabular-nums ${
                  trimmedReworkReason.length >= MIN_REWORK_REASON_LENGTH
                    ? 'text-status-success'
                    : 'text-ink-secondary'
                }`}
              >
                {trimmedReworkReason.length} / {MIN_REWORK_REASON_LENGTH}{' '}
                caracteres mínimos
              </p>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal de Fechamento na Qualidade (RN07) */}
      <Modal
        isOpen={closureOrder !== null}
        onClose={closeQualityClosureModal}
        title="Fechamento Quantitativo na Qualidade"
        description="Informe as quantidades finais antes de concluir a OP para Expedição. A soma deve ser exatamente igual ao total planejado."
        size="md"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={closeQualityClosureModal}
              disabled={movingOrderId !== null}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form="quality-closure-form"
              variant="primary"
              isLoading={
                closureOrder !== null && movingOrderId === closureOrder.id
              }
              disabled={
                !closureCalculation.matchesPlanned || movingOrderId !== null
              }
            >
              Confirmar fechamento
            </Button>
          </>
        }
      >
        {closureOrder && (
          <form
            id="quality-closure-form"
            onSubmit={handleSubmitQualityClosure}
            className="space-y-4"
            noValidate
          >
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-subtle bg-elevated px-3.5 py-2.5">
              <div>
                <p className="font-mono text-xs font-semibold text-brand">
                  {closureOrder.orderCode}
                </p>
                <p className="text-xs text-ink-secondary">
                  {closureOrder.reference.code} — {closureOrder.reference.name}
                </p>
              </div>
              <div className="text-right">
                <span className="block text-[11px] text-ink-secondary">
                  Total Planejado
                </span>
                <span className="font-mono text-sm font-semibold tabular-nums text-ink-primary">
                  {closureOrder.plannedTotal.toLocaleString('pt-BR')} pçs
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-x-3 gap-y-4 sm:grid-cols-3 sm:gap-y-1.5">
              <Input
                label="1ª Qualidade (Aprovadas)"
                type="number"
                min={0}
                step={1}
                mono
                wrapperClassName="sm:row-span-3 sm:grid-rows-subgrid"
                placeholder="0"
                value={approvedQtyInput}
                onChange={(event) => {
                  setApprovedQtyInput(event.target.value);
                  setClosureErrors((prev) => ({
                    ...prev,
                    approvedQty: undefined,
                    sum: undefined,
                  }));
                }}
                error={closureErrors.approvedQty}
                disabled={movingOrderId !== null}
                required
              />

              <Input
                label="2ª Qualidade"
                type="number"
                min={0}
                step={1}
                mono
                wrapperClassName="sm:row-span-3 sm:grid-rows-subgrid"
                value={secondQualityQtyInput}
                onChange={(event) => {
                  setSecondQualityQtyInput(event.target.value);
                  setClosureErrors((prev) => ({
                    ...prev,
                    secondQualityQty: undefined,
                    sum: undefined,
                  }));
                }}
                error={closureErrors.secondQualityQty}
                disabled={movingOrderId !== null}
                required
              />

              <Input
                label="Perda Definitiva"
                type="number"
                min={0}
                step={1}
                mono
                wrapperClassName="sm:row-span-3 sm:grid-rows-subgrid"
                value={lossQtyInput}
                onChange={(event) => {
                  setLossQtyInput(event.target.value);
                  setClosureErrors((prev) => ({
                    ...prev,
                    lossQty: undefined,
                    sum: undefined,
                  }));
                }}
                error={closureErrors.lossQty}
                disabled={movingOrderId !== null}
                required
              />
            </div>

            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 ${
                closureCalculation.matchesPlanned
                  ? 'border-status-success/40 bg-status-success/10'
                  : closureCalculation.diff > 0
                    ? 'border-status-danger/40 bg-status-danger/10'
                    : 'border-status-warning/40 bg-status-warning/10'
              }`}
            >
              <div className="flex items-center gap-2">
                {closureCalculation.matchesPlanned ? (
                  <CheckCircle2
                    className="h-4 w-4 text-status-success"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertTriangle
                    className={`h-4 w-4 ${
                      closureCalculation.diff > 0
                        ? 'text-status-danger'
                        : 'text-status-warning'
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span className="text-xs font-medium text-ink-primary">
                  Conferência (RN07):
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold tabular-nums text-ink-primary">
                  {closureCalculation.currentSum.toLocaleString('pt-BR')} /{' '}
                  {closureOrder.plannedTotal.toLocaleString('pt-BR')}
                </span>

                {closureCalculation.matchesPlanned ? (
                  <Badge variant="success">Fechamento conferido</Badge>
                ) : !closureCalculation.hasValidIntegers ? (
                  <Badge variant="warning">Preencha inteiros válidos</Badge>
                ) : closureCalculation.diff < 0 ? (
                  <Badge variant="warning">
                    Faltam{' '}
                    {Math.abs(closureCalculation.diff).toLocaleString('pt-BR')}
                  </Badge>
                ) : (
                  <Badge variant="danger">
                    Excede em{' '}
                    {closureCalculation.diff.toLocaleString('pt-BR')}
                  </Badge>
                )}
              </div>
            </div>

            {closureErrors.sum && (
              <p role="alert" className="text-xs text-status-danger">
                {closureErrors.sum}
              </p>
            )}

            <Textarea
              label="Observação do fechamento (opcional)"
              placeholder="Anotações da inspeção de qualidade..."
              rows={2}
              value={closureReasonInput}
              onChange={(event) => {
                setClosureReasonInput(event.target.value);
                setClosureErrors((prev) => ({ ...prev, reason: undefined }));
              }}
              error={closureErrors.reason}
              disabled={movingOrderId !== null}
            />
          </form>
        )}
      </Modal>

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
