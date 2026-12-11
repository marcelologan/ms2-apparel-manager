import { KeyboardEvent } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { OrderStatus, ProductionOrder } from '../../types/order';
import { Sector, UserRole } from '../../types/user';
import { Badge, Button } from '../ui';
import { StageBadge } from './StageBadge';
import {
  getOrderTransitionCapabilities,
  getVisibleKanbanStages,
} from './order-flow';

export interface OrderKanbanBoardProps {
  orders: readonly ProductionOrder[];
  userRole: UserRole | undefined;
  userSector: Sector | null | undefined;
  movingOrderId: number | null;
  onSelectOrder?: (order: ProductionOrder) => void;
  onAdvanceOrder: (order: ProductionOrder, nextStage: OrderStatus) => void;
  onRequestQualityClosure: (order: ProductionOrder) => void;
  onRequestRework: (order: ProductionOrder) => void;
}

function formatDateOnly(dateString: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString.trim());
  if (!match) {
    return '—';
  }

  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function OrderKanbanBoard({
  orders,
  userRole,
  userSector,
  movingOrderId,
  onSelectOrder,
  onAdvanceOrder,
  onRequestQualityClosure,
  onRequestRework,
}: OrderKanbanBoardProps) {
  const visibleStages = getVisibleKanbanStages(userRole, userSector);
  const isSingleColumn = visibleStages.length === 1;

  const ordersByStage = new Map<OrderStatus, ProductionOrder[]>();
  for (const stage of visibleStages) {
    ordersByStage.set(stage, []);
  }
  for (const order of orders) {
    const bucket = ordersByStage.get(order.status);
    if (bucket) {
      bucket.push(order);
    }
  }

  return (
    <div
      className={
        isSingleColumn
          ? 'w-full'
          : 'flex gap-4 overflow-x-auto pb-4'
      }
    >
      {visibleStages.map((stage) => {
        const stageOrders = ordersByStage.get(stage) ?? [];
        const stagePieces = stageOrders.reduce(
          (sum, order) => sum + order.plannedTotal,
          0,
        );

        return (
          <section
            key={stage}
            aria-label={`Etapa ${stage}`}
            className={`flex flex-col rounded-xl border border-subtle bg-surface ${
              isSingleColumn ? 'w-full' : 'w-80 shrink-0'
            }`}
          >
            <header className="flex items-center justify-between gap-2 border-b border-subtle px-4 py-3">
              <div className="flex items-center gap-2">
                <StageBadge status={stage} />
                <span className="font-mono text-xs font-semibold tabular-nums text-ink-secondary">
                  ({stageOrders.length})
                </span>
              </div>

              <span className="font-mono text-xs tabular-nums text-ink-secondary">
                {stagePieces.toLocaleString('pt-BR')} pçs
              </span>
            </header>

            <div
              className={
                isSingleColumn
                  ? 'grid grid-cols-1 gap-3 p-4 md:grid-cols-2 xl:grid-cols-3'
                  : 'flex flex-1 flex-col gap-3 p-3'
              }
            >
              {stageOrders.length === 0 ? (
                <div
                  className={`flex items-center justify-center rounded-lg border border-dashed border-subtle/80 bg-app/40 px-3 py-8 text-center text-xs text-ink-secondary ${
                    isSingleColumn ? 'md:col-span-2 xl:col-span-3' : ''
                  }`}
                >
                  Nenhuma OP nesta etapa.
                </div>
              ) : (
                stageOrders.map((order) => {
                  const capabilities = getOrderTransitionCapabilities(
                    order,
                    userRole,
                    userSector,
                  );
                  const isBusy = movingOrderId !== null;
                  const isCurrentMoving = movingOrderId === order.id;
                  const hasClosureSummary =
                    order.status === 'EXPEDICAO' &&
                    order.approvedQty !== null &&
                    order.secondQualityQty !== null &&
                    order.lossQty !== null;
                  const hasActions =
                    capabilities.canAdvance || capabilities.canRework;

                  const handleCardKeyDown = (
                    event: KeyboardEvent<HTMLElement>,
                  ) => {
                    if (!onSelectOrder || event.target !== event.currentTarget) {
                      return;
                    }

                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onSelectOrder(order);
                    }
                  };

                  return (
                    <article
                      key={order.id}
                      tabIndex={onSelectOrder ? 0 : undefined}
                      onClick={
                        onSelectOrder ? () => onSelectOrder(order) : undefined
                      }
                      onKeyDown={onSelectOrder ? handleCardKeyDown : undefined}
                      className={`flex flex-col justify-between gap-3 rounded-lg border bg-elevated p-3.5 transition-colors ${
                        order.isOverdue
                          ? 'border-status-danger/60'
                          : 'border-subtle'
                      } ${
                        onSelectOrder
                          ? 'cursor-pointer hover:border-brand/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60'
                          : ''
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-brand">
                            {order.orderCode}
                          </span>
                          {order.isOverdue && (
                            <Badge variant="danger">Atrasada</Badge>
                          )}
                        </div>

                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-medium text-ink-primary">
                              {order.reference.code}
                            </span>
                            <span className="truncate text-[11px] text-ink-secondary">
                              {order.reference.category}
                            </span>
                          </div>
                          <p
                            className="truncate text-sm font-medium text-ink-primary"
                            title={order.reference.name}
                          >
                            {order.reference.name}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-2 border-t border-subtle/70 pt-2.5 text-xs">
                          <div>
                            <span className="block text-[11px] text-ink-secondary">
                              Planejado
                            </span>
                            <span className="font-mono font-semibold tabular-nums text-ink-primary">
                              {order.plannedTotal.toLocaleString('pt-BR')} pçs
                            </span>
                          </div>

                          <div className="text-right">
                            <span className="block text-[11px] text-ink-secondary">
                              Prazo
                            </span>
                            <span
                              className={`font-mono font-medium tabular-nums ${
                                order.isOverdue
                                  ? 'text-status-danger'
                                  : 'text-ink-primary'
                              }`}
                            >
                              {formatDateOnly(order.dueDate)}
                            </span>
                          </div>
                        </div>

                        {hasClosureSummary && (
                          <div className="grid grid-cols-3 gap-1.5 rounded-md border border-subtle bg-surface/70 px-2.5 py-2 text-[11px]">
                            <div>
                              <span className="block text-ink-secondary">
                                1ª Qual.
                              </span>
                              <span className="font-mono font-semibold tabular-nums text-status-success">
                                {order.approvedQty?.toLocaleString('pt-BR')}
                              </span>
                            </div>
                            <div>
                              <span className="block text-ink-secondary">
                                2ª Qual.
                              </span>
                              <span className="font-mono font-semibold tabular-nums text-status-warning">
                                {order.secondQualityQty?.toLocaleString('pt-BR')}
                              </span>
                            </div>
                            <div>
                              <span className="block text-ink-secondary">
                                Perda
                              </span>
                              <span className="font-mono font-semibold tabular-nums text-status-danger">
                                {order.lossQty?.toLocaleString('pt-BR')}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>

                      {hasActions && (
                        <div
                          className="flex flex-col gap-2 border-t border-subtle/70 pt-2.5"
                          onClick={(event) => event.stopPropagation()}
                        >
                          {capabilities.canAdvance &&
                            capabilities.nextStage &&
                            capabilities.advanceLabel && (
                              <Button
                                variant="primary"
                                size="sm"
                                className="w-full"
                                isLoading={isCurrentMoving}
                                disabled={isBusy}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  if (capabilities.requiresQualityClosure) {
                                    onRequestQualityClosure(order);
                                    return;
                                  }

                                  if (capabilities.nextStage) {
                                    onAdvanceOrder(
                                      order,
                                      capabilities.nextStage,
                                    );
                                  }
                                }}
                                leftIcon={
                                  <ArrowRight
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                }
                              >
                                {capabilities.advanceLabel}
                              </Button>
                            )}

                          {capabilities.canRework && (
                            <Button
                              variant="secondary"
                              size="sm"
                              className="w-full"
                              disabled={isBusy}
                              onClick={(event) => {
                                event.stopPropagation();
                                onRequestRework(order);
                              }}
                              leftIcon={
                                <RotateCcw
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              }
                            >
                              Retrabalho
                            </Button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
