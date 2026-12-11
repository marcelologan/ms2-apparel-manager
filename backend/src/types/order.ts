export const ORDER_STATUSES = [
  'PLANEJADA',
  'CORTE',
  'COSTURA',
  'ACABAMENTO',
  'QUALIDADE',
  'EXPEDICAO',
  'CANCELADA',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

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

export function isOrderStatus(value: unknown): value is OrderStatus {
  return (
    typeof value === 'string' &&
    (ORDER_STATUSES as readonly string[]).includes(value)
  );
}

export function isLinearOrderStatus(
  status: OrderStatus,
): status is LinearOrderStatus {
  return (LINEAR_ORDER_FLOW as readonly string[]).includes(status);
}

export function isTerminalOrderStatus(status: OrderStatus): boolean {
  return TERMINAL_ORDER_STATUSES.includes(status);
}

export function isProductiveOrderStatus(status: OrderStatus): boolean {
  return PRODUCTIVE_ORDER_STATUSES.includes(status);
}

export interface ProductionOrderReferenceSummary {
  id: number;
  code: string;
  name: string;
  category: string;
}

export interface ProductionOrderItem {
  id: number;
  orderId: number;
  color: string;
  size: string;
  quantity: number;
}

export interface StageHistoryEntry {
  id: number;
  orderId: number;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  isRework: boolean;
  reason: string | null;
  changedBy: number;
  changedByName: string;
  createdAt: string;
}

export interface OrderNote {
  id: number;
  orderId: number;
  stageAtTime: OrderStatus;
  content: string;
  createdBy: number;
  createdByName: string;
  createdAt: string;
}

export interface OrderFinancialSummary {
  unitCost: number;
  unitSalePrice: number;
  totalCost: number;
  estimatedRevenue: number | null;
  estimatedProfit: number | null;
  profitMarginPercent: number | null;
  wasteCost: number | null;
  wastePercent: number | null;
  isClosed: boolean;
}

export interface ProductionOrderBase {
  id: number;
  orderCode: string;
  referenceId: number;
  reference: ProductionOrderReferenceSummary;
  status: OrderStatus;
  dueDate: string;
  isOverdue: boolean;
  plannedTotal: number;
  approvedQty: number | null;
  secondQualityQty: number | null;
  lossQty: number | null;
  notes: string | null;
  cancelReason: string | null;
  createdBy: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface ProductionOrder extends ProductionOrderBase {
  unitCost: number;
  unitSalePrice: number;
}

export type ProductionOrderListItem = ProductionOrder | ProductionOrderBase;

export type CreatedProductionOrder = ProductionOrder & {
  items: ProductionOrderItem[];
};

export type CreatedProductionOrderResponse = (
  | ProductionOrder
  | ProductionOrderBase
) & {
  items: ProductionOrderItem[];
};

export interface ProductionOrderDetailBase {
  order: ProductionOrderBase;
  items: ProductionOrderItem[];
  stageHistory: StageHistoryEntry[];
  notes: OrderNote[];
}

export interface AdminProductionOrderDetail {
  order: ProductionOrder;
  items: ProductionOrderItem[];
  stageHistory: StageHistoryEntry[];
  notes: OrderNote[];
  financialSummary: OrderFinancialSummary;
}

export type ProductionOrderDetailResponse =
  | AdminProductionOrderDetail
  | ProductionOrderDetailBase;
