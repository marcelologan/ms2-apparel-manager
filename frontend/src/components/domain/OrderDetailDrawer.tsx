import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  DollarSign,
  RotateCw,
  Send,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../contexts/auth-context';
import { useToast } from '../../contexts/toast-context';
import { ApiError } from '../../services/api';
import { orderService } from '../../services/order.service';
import {
  ProductionOrderDetail,
  ProductionOrderItem,
} from '../../types/order';
import {
  Badge,
  Button,
  DataTable,
  DataTableColumn,
  Drawer,
  Modal,
  Textarea,
} from '../ui';
import {
  canAddOrderNote,
  canCancelOrder,
  canDeleteOrder,
  MIN_CANCEL_REASON_LENGTH,
} from './order-flow';
import { OrderTimeline } from './OrderTimeline';
import { StageBadge } from './StageBadge';

export interface OrderDetailDrawerProps {
  orderId: number | null;
  onClose: () => void;
  onOrderDeleted?: (orderId: number) => void;
  onOrderChanged?: () => void;
}

const CURRENCY_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
});

function formatCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }

  return CURRENCY_FORMATTER.format(value);
}

function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }

  return `${value.toFixed(2).replace('.', ',')}%`;
}

function formatDateOnly(dateString: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString.trim());
  if (!match) {
    return '—';
  }

  return `${match[3]}/${match[2]}/${match[1]}`;
}

function formatDateTime(isoString: string | null): string {
  if (!isoString) {
    return '—';
  }

  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return DATE_TIME_FORMATTER.format(date);
}

const GRADE_COLUMNS: readonly DataTableColumn<ProductionOrderItem>[] = [
  {
    key: 'color',
    header: 'Cor',
    render: (item) => (
      <span className="text-xs font-medium text-ink-primary">{item.color}</span>
    ),
  },
  {
    key: 'size',
    header: 'Tamanho',
    render: (item) => (
      <span className="font-mono text-xs font-semibold text-ink-primary">
        {item.size}
      </span>
    ),
  },
  {
    key: 'quantity',
    header: 'Qtd. Planejada',
    align: 'right',
    render: (item) => (
      <span className="font-mono text-xs font-semibold tabular-nums text-ink-primary">
        {item.quantity.toLocaleString('pt-BR')} pçs
      </span>
    ),
  },
];

export function OrderDetailDrawer({
  orderId,
  onClose,
  onOrderDeleted,
  onOrderChanged,
}: OrderDetailDrawerProps) {
  const { token, user: currentUser, logout } = useAuth();
  const { showToast } = useToast();

  const [detail, setDetail] = useState<ProductionOrderDetail | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [noteContent, setNoteContent] = useState<string>('');
  const [noteError, setNoteError] = useState<string | undefined>(undefined);
  const [isSubmittingNote, setIsSubmittingNote] = useState<boolean>(false);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<boolean>(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState<boolean>(false);
  const [cancelReason, setCancelReason] = useState<string>('');
  const [cancelReasonError, setCancelReasonError] = useState<
    string | undefined
  >(undefined);
  const [isMutatingOrder, setIsMutatingOrder] = useState<boolean>(false);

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

  const loadOrderDetail = useCallback(
    async (signal?: AbortSignal) => {
      if (!token || orderId === null) {
        return;
      }

      setIsLoading(true);
      setErrorMessage(null);

      try {
        const data = await orderService.getById(token, orderId, signal);
        setDetail(data);
      } catch (error: unknown) {
        if (signal?.aborted) {
          return;
        }
        const message = handleApiFailure(
          error,
          'Não foi possível carregar os detalhes da Ordem de Produção.',
        );
        setErrorMessage(message);
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [token, orderId, handleApiFailure],
  );

  useEffect(() => {
    if (orderId === null) {
      setDetail(null);
      setErrorMessage(null);
      setNoteContent('');
      setNoteError(undefined);
      setIsDeleteModalOpen(false);
      setIsCancelModalOpen(false);
      setCancelReason('');
      setCancelReasonError(undefined);
      return;
    }

    setDetail(null);
    setNoteContent('');
    setNoteError(undefined);
    setIsDeleteModalOpen(false);
    setIsCancelModalOpen(false);
    setCancelReason('');
    setCancelReasonError(undefined);

    const controller = new AbortController();
    void loadOrderDetail(controller.signal);

    return () => {
      controller.abort();
    };
  }, [orderId, loadOrderDetail]);

  const order = detail?.order ?? null;
  const isAdmin = currentUser?.role === 'ADMIN';
  const showFinancialSummary = isAdmin && detail?.financialSummary !== undefined;

  const allowAddNote =
    order !== null &&
    canAddOrderNote(order.status, currentUser?.role, currentUser?.sector);
  const allowDelete =
    order !== null && canDeleteOrder(order.status, currentUser?.role);
  const allowCancel =
    order !== null && canCancelOrder(order.status, currentUser?.role);

  const handleSubmitNote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token || !order || isSubmittingNote) {
      return;
    }

    const trimmed = noteContent.trim();
    if (!trimmed) {
      setNoteError('Descreva a ocorrência operacional antes de registrar.');
      return;
    }

    if (trimmed.length > 5000) {
      setNoteError('A ocorrência deve ter no máximo 5000 caracteres.');
      return;
    }

    setIsSubmittingNote(true);
    setNoteError(undefined);

    try {
      const createdNote = await orderService.addNote(token, order.id, {
        content: trimmed,
      });

      setDetail((prev) =>
        prev
          ? {
              ...prev,
              notes: [...prev.notes, createdNote],
            }
          : prev,
      );
      setNoteContent('');

      showToast({
        type: 'success',
        title: 'Ocorrência registrada',
        message: `Ocorrência adicionada à ${order.orderCode}.`,
      });
    } catch (error: unknown) {
      const message = handleApiFailure(
        error,
        'Não foi possível registrar a ocorrência operacional.',
      );
      showToast({
        type: 'error',
        title: 'Erro ao registrar ocorrência',
        message,
      });
    } finally {
      setIsSubmittingNote(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!token || !order || isMutatingOrder) {
      return;
    }

    setIsMutatingOrder(true);
    try {
      await orderService.remove(token, order.id);

      showToast({
        type: 'success',
        title: 'Ordem de Produção excluída',
        message: `${order.orderCode} foi removida definitivamente.`,
      });

      setIsDeleteModalOpen(false);
      onOrderDeleted?.(order.id);
      onClose();
    } catch (error: unknown) {
      const message = handleApiFailure(
        error,
        'Não foi possível excluir a Ordem de Produção.',
      );
      showToast({
        type: 'error',
        title: 'Erro ao excluir OP',
        message,
      });
    } finally {
      setIsMutatingOrder(false);
    }
  };

  const trimmedCancelReason = cancelReason.trim();
  const isCancelReasonValid =
    trimmedCancelReason.length >= MIN_CANCEL_REASON_LENGTH &&
    trimmedCancelReason.length <= 2000;

  const handleSubmitCancel = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token || !order || isMutatingOrder) {
      return;
    }

    if (trimmedCancelReason.length < MIN_CANCEL_REASON_LENGTH) {
      setCancelReasonError(
        `Informe um motivo com pelo menos ${MIN_CANCEL_REASON_LENGTH} caracteres.`,
      );
      return;
    }

    if (trimmedCancelReason.length > 2000) {
      setCancelReasonError('O motivo deve ter no máximo 2000 caracteres.');
      return;
    }

    setIsMutatingOrder(true);
    setCancelReasonError(undefined);

    try {
      const updated = await orderService.cancel(token, order.id, {
        reason: trimmedCancelReason,
      });

      showToast({
        type: 'warning',
        title: 'Ordem de Produção cancelada',
        message: `${updated.orderCode} foi encerrada como Cancelada.`,
      });

      setIsCancelModalOpen(false);
      setCancelReason('');
      await loadOrderDetail();
      onOrderChanged?.();
    } catch (error: unknown) {
      const message = handleApiFailure(
        error,
        'Não foi possível cancelar a Ordem de Produção.',
      );
      showToast({
        type: 'error',
        title: 'Erro ao cancelar OP',
        message,
      });
    } finally {
      setIsMutatingOrder(false);
    }
  };

  const drawerTitle = order ? (
    <span className="font-mono text-brand">{order.orderCode}</span>
  ) : (
    'Detalhes da Ordem de Produção'
  );

  const drawerSubtitle = order
    ? `${order.reference.code} — ${order.reference.name} (${order.reference.category})`
    : undefined;

  const drawerHeaderExtra = order ? (
    <div className="flex flex-wrap items-center gap-2">
      <StageBadge status={order.status} />
      {order.isOverdue && <Badge variant="danger">Atrasada</Badge>}
    </div>
  ) : undefined;

  const hasFooterActions = !isLoading && !errorMessage && (allowDelete || allowCancel);

  const drawerFooter = hasFooterActions ? (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <p className="text-xs text-ink-secondary">
        {allowDelete
          ? 'OP ainda em Planejada: exclusão física permitida (RN09).'
          : 'OP em produção: cancelamento lógico exige motivo (RN09).'}
      </p>

      <div className="flex items-center gap-2">
        {allowDelete && (
          <Button
            variant="danger"
            size="sm"
            onClick={() => setIsDeleteModalOpen(true)}
            disabled={isMutatingOrder || isSubmittingNote}
            leftIcon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Excluir OP
          </Button>
        )}

        {allowCancel && (
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              setCancelReason('');
              setCancelReasonError(undefined);
              setIsCancelModalOpen(true);
            }}
            disabled={isMutatingOrder || isSubmittingNote}
            leftIcon={<Ban className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Cancelar OP
          </Button>
        )}
      </div>
    </div>
  ) : undefined;

  return (
    <>
      <Drawer
        isOpen={orderId !== null}
        onClose={onClose}
        title={drawerTitle}
        subtitle={drawerSubtitle}
        headerExtra={drawerHeaderExtra}
        footer={drawerFooter}
        size="xl"
        closeDisabled={
          isDeleteModalOpen ||
          isCancelModalOpen ||
          isSubmittingNote ||
          isMutatingOrder
        }
      >
        {isLoading ? (
          <div className="space-y-5" aria-busy="true" aria-label="Carregando detalhes da OP">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="h-16 animate-pulse rounded-lg bg-elevated" />
              <div className="h-16 animate-pulse rounded-lg bg-elevated" />
              <div className="h-16 animate-pulse rounded-lg bg-elevated" />
              <div className="h-16 animate-pulse rounded-lg bg-elevated" />
            </div>
            <div className="h-40 animate-pulse rounded-xl bg-elevated" />
            <div className="h-52 animate-pulse rounded-xl bg-elevated" />
          </div>
        ) : errorMessage ? (
          <div
            role="alert"
            className="flex flex-col items-center justify-center gap-4 rounded-xl border border-status-danger/40 bg-elevated/40 px-6 py-12 text-center"
          >
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-status-danger/15 text-status-danger">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="max-w-md space-y-1">
              <p className="text-sm font-semibold text-ink-primary">
                Falha ao carregar Ordem de Produção
              </p>
              <p className="text-xs text-ink-secondary">{errorMessage}</p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                void loadOrderDetail();
              }}
              leftIcon={<RotateCw className="h-4 w-4" aria-hidden="true" />}
            >
              Tentar novamente
            </Button>
          </div>
        ) : detail && order ? (
          <div className="space-y-6">
            {/* Resumo Operacional */}
            <section aria-label="Resumo operacional" className="space-y-3">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-subtle bg-elevated/60 p-3">
                  <span className="block text-[11px] text-ink-secondary">
                    Planejado
                  </span>
                  <span className="mt-1 block font-mono text-sm font-semibold tabular-nums text-ink-primary">
                    {order.plannedTotal.toLocaleString('pt-BR')} pçs
                  </span>
                </div>

                <div className="rounded-lg border border-subtle bg-elevated/60 p-3">
                  <span className="block text-[11px] text-ink-secondary">
                    Prazo de Entrega
                  </span>
                  <span
                    className={`mt-1 block font-mono text-sm font-semibold tabular-nums ${
                      order.isOverdue
                        ? 'text-status-danger'
                        : 'text-ink-primary'
                    }`}
                  >
                    {formatDateOnly(order.dueDate)}
                  </span>
                </div>

                <div className="rounded-lg border border-subtle bg-elevated/60 p-3">
                  <span className="block text-[11px] text-ink-secondary">
                    Emissão
                  </span>
                  <span className="mt-1 block font-mono text-xs font-medium tabular-nums text-ink-primary">
                    {formatDateTime(order.createdAt)}
                  </span>
                </div>

                <div className="rounded-lg border border-subtle bg-elevated/60 p-3">
                  <span className="block text-[11px] text-ink-secondary">
                    {order.status === 'CANCELADA'
                      ? 'Última Atualização'
                      : 'Conclusão'}
                  </span>
                  <span className="mt-1 block font-mono text-xs font-medium tabular-nums text-ink-primary">
                    {order.completedAt
                      ? formatDateTime(order.completedAt)
                      : order.status === 'CANCELADA'
                        ? formatDateTime(order.updatedAt)
                        : 'Em aberto'}
                  </span>
                </div>
              </div>

              {order.notes && (
                <div className="rounded-lg border border-subtle bg-elevated/40 px-3.5 py-2.5 text-xs">
                  <span className="block text-[11px] font-medium uppercase tracking-wider text-ink-secondary">
                    Observações iniciais
                  </span>
                  <p className="mt-1 whitespace-pre-wrap text-ink-primary">
                    {order.notes}
                  </p>
                </div>
              )}

              {order.status === 'CANCELADA' && order.cancelReason && (
                <div
                  role="status"
                  className="rounded-lg border border-status-danger/40 bg-status-danger/10 px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-1.5 font-semibold text-status-danger">
                    <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Motivo do cancelamento</span>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-ink-primary">
                    {order.cancelReason}
                  </p>
                </div>
              )}
            </section>

            {/* Fechamento Quantitativo (EXPEDICAO) */}
            {order.status === 'EXPEDICAO' &&
              order.approvedQty !== null &&
              order.secondQualityQty !== null &&
              order.lossQty !== null && (
                <section
                  aria-label="Fechamento quantitativo"
                  className="space-y-2.5"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2
                      className="h-4 w-4 text-status-success"
                      aria-hidden="true"
                    />
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                      Fechamento Quantitativo (RN07)
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-lg border border-status-success/35 bg-status-success/10 p-3">
                      <span className="block text-[11px] text-ink-secondary">
                        1ª Qualidade (Aprovadas)
                      </span>
                      <div className="mt-1 flex items-baseline justify-between gap-2">
                        <span className="font-mono text-sm font-semibold tabular-nums text-status-success">
                          {order.approvedQty.toLocaleString('pt-BR')} pçs
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-ink-secondary">
                          {order.plannedTotal > 0
                            ? formatPercent(
                                (order.approvedQty / order.plannedTotal) * 100,
                              )
                            : '—'}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-lg border border-status-warning/35 bg-status-warning/10 p-3">
                      <span className="block text-[11px] text-ink-secondary">
                        2ª Qualidade
                      </span>
                      <div className="mt-1 flex items-baseline justify-between gap-2">
                        <span className="font-mono text-sm font-semibold tabular-nums text-status-warning">
                          {order.secondQualityQty.toLocaleString('pt-BR')} pçs
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-ink-secondary">
                          {order.plannedTotal > 0
                            ? formatPercent(
                                (order.secondQualityQty / order.plannedTotal) *
                                  100,
                              )
                            : '—'}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-lg border border-status-danger/35 bg-status-danger/10 p-3">
                      <span className="block text-[11px] text-ink-secondary">
                        Perda Definitiva
                      </span>
                      <div className="mt-1 flex items-baseline justify-between gap-2">
                        <span className="font-mono text-sm font-semibold tabular-nums text-status-danger">
                          {order.lossQty.toLocaleString('pt-BR')} pçs
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-ink-secondary">
                          {order.plannedTotal > 0
                            ? formatPercent(
                                (order.lossQty / order.plannedTotal) * 100,
                              )
                            : '—'}
                        </span>
                      </div>
                    </div>
                  </div>
                </section>
              )}

            {/* Resumo Financeiro — Exclusivo ADMIN (RN12) */}
            {showFinancialSummary && detail.financialSummary && (
              <section
                aria-label="Resumo financeiro"
                className="space-y-3 rounded-xl border border-brand/30 bg-elevated/50 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <DollarSign
                      className="h-4 w-4 text-brand"
                      aria-hidden="true"
                    />
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-primary">
                      Resumo Financeiro
                    </h3>
                  </div>
                  <Badge variant="primary">Restrito ADMIN</Badge>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-subtle bg-surface/70 p-2.5">
                    <span className="block text-[11px] text-ink-secondary">
                      Custo Unit. (Snapshot)
                    </span>
                    <span className="mt-0.5 block font-mono text-xs font-semibold tabular-nums text-ink-primary">
                      {formatCurrency(detail.financialSummary.unitCost)}
                    </span>
                  </div>

                  <div className="rounded-lg border border-subtle bg-surface/70 p-2.5">
                    <span className="block text-[11px] text-ink-secondary">
                      Venda Unit. (Snapshot)
                    </span>
                    <span className="mt-0.5 block font-mono text-xs font-semibold tabular-nums text-ink-primary">
                      {formatCurrency(detail.financialSummary.unitSalePrice)}
                    </span>
                  </div>

                  <div className="col-span-2 rounded-lg border border-subtle bg-surface/70 p-2.5 sm:col-span-1">
                    <span className="block text-[11px] text-ink-secondary">
                      Custo Total da OP
                    </span>
                    <span className="mt-0.5 block font-mono text-xs font-semibold tabular-nums text-ink-primary">
                      {formatCurrency(detail.financialSummary.totalCost)}
                    </span>
                  </div>
                </div>

                {detail.financialSummary.isClosed ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-lg border border-subtle bg-surface/70 p-2.5">
                      <span className="block text-[11px] text-ink-secondary">
                        Receita Estimada (1ª Qual.)
                      </span>
                      <span className="mt-0.5 block font-mono text-xs font-semibold tabular-nums text-ink-primary">
                        {formatCurrency(
                          detail.financialSummary.estimatedRevenue,
                        )}
                      </span>
                    </div>

                    <div className="rounded-lg border border-subtle bg-surface/70 p-2.5">
                      <span className="block text-[11px] text-ink-secondary">
                        Lucro Estimado
                      </span>
                      <div className="mt-0.5 flex items-baseline justify-between gap-2">
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums ${
                            (detail.financialSummary.estimatedProfit ?? 0) >= 0
                              ? 'text-status-success'
                              : 'text-status-danger'
                          }`}
                        >
                          {formatCurrency(
                            detail.financialSummary.estimatedProfit,
                          )}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-ink-secondary">
                          {formatPercent(
                            detail.financialSummary.profitMarginPercent,
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-lg border border-subtle bg-surface/70 p-2.5">
                      <span className="block text-[11px] text-ink-secondary">
                        Desperdício (Perda)
                      </span>
                      <div className="mt-0.5 flex items-baseline justify-between gap-2">
                        <span className="font-mono text-xs font-semibold tabular-nums text-status-danger">
                          {formatCurrency(detail.financialSummary.wasteCost)}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-ink-secondary">
                          {formatPercent(detail.financialSummary.wastePercent)}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-ink-secondary">
                    {order.status === 'CANCELADA'
                      ? 'OP cancelada antes do fechamento na Qualidade: receita estimada, lucro e desperdício não aplicáveis.'
                      : 'Receita estimada, lucro e desperdício serão calculados após o fechamento quantitativo na Qualidade.'}
                  </p>
                )}
              </section>
            )}

            {/* Grade Completa */}
            <section aria-label="Grade da Ordem de Produção" className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                  Grade (Cor × Tamanho)
                </h3>
                <span className="font-mono text-xs tabular-nums text-ink-secondary">
                  Total:{' '}
                  <strong className="text-ink-primary">
                    {order.plannedTotal.toLocaleString('pt-BR')} pçs
                  </strong>
                </span>
              </div>

              <DataTable<ProductionOrderItem>
                columns={GRADE_COLUMNS}
                data={detail.items}
                rowKey={(item) => item.id}
                emptyTitle="Grade sem itens"
                emptyDescription="Nenhum item encontrado para esta OP."
              />
            </section>

            {/* Timeline Unificada */}
            <section aria-label="Timeline da OP" className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                Timeline de Etapas e Ocorrências
              </h3>
              <OrderTimeline
                stageHistory={detail.stageHistory}
                notes={detail.notes}
              />
            </section>

            {/* Formulário de Nova Ocorrência (RF09, RN08, RN02) */}
            {allowAddNote && (
              <section
                aria-label="Registrar ocorrência operacional"
                className="rounded-xl border border-subtle bg-elevated/40 p-4"
              >
                <form
                  onSubmit={handleSubmitNote}
                  className="space-y-3"
                  noValidate
                >
                  <Textarea
                    label="Nova Ocorrência Operacional"
                    placeholder="Registre observações de chão de fábrica (ex.: falta de aviamento, ajuste de costura, troca de lote)..."
                    rows={3}
                    value={noteContent}
                    onChange={(event) => {
                      setNoteContent(event.target.value);
                      if (noteError) {
                        setNoteError(undefined);
                      }
                    }}
                    error={noteError}
                    disabled={isSubmittingNote || isMutatingOrder}
                    required
                  />

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-ink-secondary">
                      Ocorrências são registradas na etapa atual e são
                      imutáveis (RN10).
                    </span>

                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      isLoading={isSubmittingNote}
                      disabled={isSubmittingNote || isMutatingOrder}
                      leftIcon={
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      }
                    >
                      Registrar ocorrência
                    </Button>
                  </div>
                </form>
              </section>
            )}
          </div>
        ) : null}
      </Drawer>

      {/* Modal de Confirmação de Exclusão Física (PLANEJADA — RN09) */}
      <Modal
        isOpen={isDeleteModalOpen && order !== null}
        onClose={() => {
          if (!isMutatingOrder) {
            setIsDeleteModalOpen(false);
          }
        }}
        title="Excluir Ordem de Produção"
        description="Esta ação remove definitivamente a OP planejada, sua grade e seu registro inicial. Não pode ser desfeita."
        size="sm"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setIsDeleteModalOpen(false)}
              disabled={isMutatingOrder}
            >
              Voltar
            </Button>
            <Button
              variant="danger"
              isLoading={isMutatingOrder}
              disabled={isMutatingOrder}
              onClick={() => {
                void handleConfirmDelete();
              }}
              leftIcon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
            >
              Confirmar exclusão
            </Button>
          </>
        }
      >
        {order && (
          <div className="space-y-3">
            <div className="rounded-lg border border-status-danger/35 bg-status-danger/10 p-3 text-xs text-ink-primary">
              Deseja excluir permanentemente a OP{' '}
              <span className="font-mono font-semibold text-brand">
                {order.orderCode}
              </span>{' '}
              ({order.reference.code} — {order.reference.name})?
            </div>
          </div>
        )}
      </Modal>

      {/* Modal de Cancelamento Lógico (Em Produção — RN09) */}
      <Modal
        isOpen={isCancelModalOpen && order !== null}
        onClose={() => {
          if (!isMutatingOrder) {
            setIsCancelModalOpen(false);
          }
        }}
        title="Cancelar Ordem de Produção"
        description="O cancelamento encerra o fluxo da OP de forma irreversível (RN08) e grava o motivo na timeline (RN09)."
        size="md"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setIsCancelModalOpen(false)}
              disabled={isMutatingOrder}
            >
              Voltar
            </Button>
            <Button
              type="submit"
              form="cancel-order-form"
              variant="danger"
              isLoading={isMutatingOrder}
              disabled={!isCancelReasonValid || isMutatingOrder}
              leftIcon={<Ban className="h-4 w-4" aria-hidden="true" />}
            >
              Confirmar cancelamento
            </Button>
          </>
        }
      >
        {order && (
          <form
            id="cancel-order-form"
            onSubmit={handleSubmitCancel}
            className="space-y-4"
            noValidate
          >
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-subtle bg-elevated px-3.5 py-2.5">
              <div>
                <p className="font-mono text-xs font-semibold text-brand">
                  {order.orderCode}
                </p>
                <p className="text-xs text-ink-secondary">
                  {order.reference.code} — {order.reference.name}
                </p>
              </div>
              <StageBadge status={order.status} />
            </div>

            <div className="space-y-1.5">
              <Textarea
                label="Motivo do cancelamento"
                placeholder="Descreva o motivo operacional ou comercial do cancelamento..."
                rows={4}
                value={cancelReason}
                onChange={(event) => {
                  setCancelReason(event.target.value);
                  if (cancelReasonError) {
                    setCancelReasonError(undefined);
                  }
                }}
                error={cancelReasonError}
                disabled={isMutatingOrder}
                required
              />
              <p
                className={`font-mono text-[11px] tabular-nums ${
                  trimmedCancelReason.length >= MIN_CANCEL_REASON_LENGTH
                    ? 'text-status-success'
                    : 'text-ink-secondary'
                }`}
              >
                {trimmedCancelReason.length} / {MIN_CANCEL_REASON_LENGTH}{' '}
                caracteres mínimos
              </p>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
