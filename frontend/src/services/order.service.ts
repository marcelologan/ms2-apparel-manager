import {
  CreateOrderRequest,
  CreatedProductionOrder,
  OrderStatus,
  ProductionOrder,
  TransitionOrderStageRequest,
} from '../types/order';
import { apiClient } from './api';

export interface ListOrdersParams {
  status?: OrderStatus;
  referenceId?: number;
  overdue?: boolean;
  search?: string;
}

export const orderService = {
  list(
    token: string,
    params: ListOrdersParams = {},
    signal?: AbortSignal,
  ): Promise<ProductionOrder[]> {
    const searchParams = new URLSearchParams();

    if (params.status !== undefined) {
      searchParams.set('status', params.status);
    }

    if (params.referenceId !== undefined) {
      searchParams.set('referenceId', String(params.referenceId));
    }

    if (params.overdue !== undefined) {
      searchParams.set('overdue', String(params.overdue));
    }

    const trimmedSearch = params.search?.trim();
    if (trimmedSearch) {
      searchParams.set('search', trimmedSearch);
    }

    const queryString = searchParams.toString();
    const path = queryString ? `/orders?${queryString}` : '/orders';

    return apiClient.get<ProductionOrder[]>(path, { token, signal });
  },

  create(
    token: string,
    payload: CreateOrderRequest,
    signal?: AbortSignal,
  ): Promise<CreatedProductionOrder> {
    return apiClient.post<CreatedProductionOrder>('/orders', payload, {
      token,
      signal,
    });
  },

  transitionStage(
    token: string,
    orderId: number,
    payload: TransitionOrderStageRequest,
    signal?: AbortSignal,
  ): Promise<ProductionOrder> {
    return apiClient.patch<ProductionOrder>(
      `/orders/${orderId}/stage`,
      payload,
      {
        token,
        signal,
      },
    );
  },
};
