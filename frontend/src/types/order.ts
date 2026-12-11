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

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PLANEJADA: 'Planejada',
  CORTE: 'Corte',
  COSTURA: 'Costura',
  ACABAMENTO: 'Acabamento',
  QUALIDADE: 'Qualidade',
  EXPEDICAO: 'Expedição',
  CANCELADA: 'Cancelada',
};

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

export interface ProductionOrder {
  id: number;
  orderCode: string;
  referenceId: number;
  reference: ProductionOrderReferenceSummary;
  status: OrderStatus;
  dueDate: string;
  isOverdue: boolean;
  plannedTotal: number;
  unitCost?: number;
  unitSalePrice?: number;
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

export interface CreatedProductionOrder extends ProductionOrder {
  items: ProductionOrderItem[];
}

export interface CreateOrderItemRequest {
  color: string;
  size: string;
  quantity: number;
}

export interface CreateOrderRequest {
  referenceId: number;
  dueDate: string;
  notes?: string | null;
  items: CreateOrderItemRequest[];
}

export interface TransitionOrderStageRequest {
  targetStatus: OrderStatus;
  reason?: string | null;
  approvedQty?: number;
  secondQualityQty?: number;
  lossQty?: number;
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

export interface ProductionOrderDetail {
  order: ProductionOrder;
  items: ProductionOrderItem[];
  stageHistory: StageHistoryEntry[];
  notes: OrderNote[];
  financialSummary?: OrderFinancialSummary;
}

export interface CreateOrderNoteRequest {
  content: string;
}

export interface CancelOrderRequest {
  reason: string;
}
