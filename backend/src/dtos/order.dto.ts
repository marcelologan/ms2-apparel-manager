import { OrderStatus } from '../types/order';

export interface ListOrdersQueryDto {
  status?: OrderStatus;
  referenceId?: number;
  overdue?: boolean;
  search?: string;
}

export interface CreateOrderItemDto {
  color: string;
  size: string;
  quantity: number;
}

export interface CreateOrderDto {
  referenceId: number;
  dueDate: string;
  notes?: string | null;
  items: CreateOrderItemDto[];
}

export interface TransitionOrderStageDto {
  targetStatus: OrderStatus;
  reason?: string | null;
  approvedQty?: number;
  secondQualityQty?: number;
  lossQty?: number;
}

export interface CreateOrderNoteDto {
  content: string;
}

export interface CancelOrderDto {
  reason: string;
}
