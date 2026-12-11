import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  OrderStatus,
  ProductionOrder,
} from '../../types/order';
import { Sector, UserRole } from '../../types/user';

export const LINEAR_ORDER_FLOW = [
  'PLANEJADA',
  'CORTE',
  'COSTURA',
  'ACABAMENTO',
  'QUALIDADE',
  'EXPEDICAO',
] as const;

export type LinearOrderStatus = (typeof LINEAR_ORDER_FLOW)[number];

export const TERMINAL_ORDER_STATUSES: readonly OrderStatus[] = [
  'EXPEDICAO',
  'CANCELADA',
];

export const PRODUCTIVE_ORDER_STATUSES: readonly OrderStatus[] = [
  'CORTE',
  'COSTURA',
  'ACABAMENTO',
  'QUALIDADE',
];

export const MIN_REWORK_REASON_LENGTH = 10;
export const MIN_CANCEL_REASON_LENGTH = 10;

export interface OrderTransitionCapabilities {
  canAdvance: boolean;
  nextStage: OrderStatus | null;
  requiresQualityClosure: boolean;
  advanceLabel: string | null;
  canRework: boolean;
  reworkTargets: readonly OrderStatus[];
}

export function isTerminalOrderStatus(status: OrderStatus): boolean {
  return TERMINAL_ORDER_STATUSES.includes(status);
}

export function isProductiveOrderStatus(status: OrderStatus): boolean {
  return PRODUCTIVE_ORDER_STATUSES.includes(status);
}

export function canDeleteOrder(
  status: OrderStatus,
  role: UserRole | undefined,
): boolean {
  return (role === 'ADMIN' || role === 'PCP') && status === 'PLANEJADA';
}

export function canCancelOrder(
  status: OrderStatus,
  role: UserRole | undefined,
): boolean {
  return (
    (role === 'ADMIN' || role === 'PCP') && isProductiveOrderStatus(status)
  );
}

export function canAddOrderNote(
  status: OrderStatus,
  role: UserRole | undefined,
  sector: Sector | null | undefined,
): boolean {
  if (!role || isTerminalOrderStatus(status)) {
    return false;
  }

  if (role === 'ADMIN' || role === 'PCP') {
    return true;
  }

  return role === 'SUPERVISOR' && Boolean(sector) && sector === status;
}

export function getNextOrderStage(status: OrderStatus): OrderStatus | null {
  const index = (LINEAR_ORDER_FLOW as readonly string[]).indexOf(status);
  if (index === -1 || index >= LINEAR_ORDER_FLOW.length - 1) {
    return null;
  }

  return LINEAR_ORDER_FLOW[index + 1];
}

/**
 * Retorna etapas produtivas anteriores válidas para retrabalho (RN06),
 * ordenadas da mais próxima para a mais anterior, nunca incluindo PLANEJADA.
 */
export function getValidReworkTargets(status: OrderStatus): OrderStatus[] {
  const index = (LINEAR_ORDER_FLOW as readonly string[]).indexOf(status);
  if (index <= 1 || status === 'EXPEDICAO') {
    return [];
  }

  const targets: OrderStatus[] = [];
  for (let i = index - 1; i >= 1; i -= 1) {
    targets.push(LINEAR_ORDER_FLOW[i]);
  }

  return targets;
}

/**
 * Colunas visíveis no Kanban conforme o perfil autenticado (RN02).
 */
export function getVisibleKanbanStages(
  role: UserRole | undefined,
  sector: Sector | null | undefined,
): readonly OrderStatus[] {
  if (role === 'SUPERVISOR') {
    return sector ? [sector] : [];
  }

  return ORDER_STATUSES;
}

export function getOrderTransitionCapabilities(
  order: ProductionOrder,
  role: UserRole | undefined,
  sector: Sector | null | undefined,
): OrderTransitionCapabilities {
  if (!role || isTerminalOrderStatus(order.status)) {
    return {
      canAdvance: false,
      nextStage: null,
      requiresQualityClosure: false,
      advanceLabel: null,
      canRework: false,
      reworkTargets: [],
    };
  }

  const isAllowedSupervisor =
    role === 'SUPERVISOR' ? sector === order.status : true;

  if (!isAllowedSupervisor) {
    return {
      canAdvance: false,
      nextStage: null,
      requiresQualityClosure: false,
      advanceLabel: null,
      canRework: false,
      reworkTargets: [],
    };
  }

  const nextStage = getNextOrderStage(order.status);
  const canReleasePlanned = role === 'ADMIN' || role === 'PCP';
  const canAdvance =
    nextStage !== null &&
    (order.status !== 'PLANEJADA' || canReleasePlanned);

  const requiresQualityClosure =
    order.status === 'QUALIDADE' && nextStage === 'EXPEDICAO';

  let advanceLabel: string | null = null;
  if (canAdvance && nextStage) {
    if (order.status === 'PLANEJADA') {
      advanceLabel = 'Liberar p/ Corte';
    } else if (requiresQualityClosure) {
      advanceLabel = 'Fechar p/ Expedição';
    } else {
      advanceLabel = `Avançar → ${ORDER_STATUS_LABELS[nextStage]}`;
    }
  }

  const reworkTargets = getValidReworkTargets(order.status);

  return {
    canAdvance,
    nextStage,
    requiresQualityClosure,
    advanceLabel,
    canRework: reworkTargets.length > 0,
    reworkTargets,
  };
}
