import { DashboardMetricsResponse } from '../types/dashboard';
import { apiClient } from './api';

export const dashboardService = {
  getMetrics(
    token: string,
    signal?: AbortSignal,
  ): Promise<DashboardMetricsResponse> {
    return apiClient.get<DashboardMetricsResponse>('/dashboard/metrics', {
      token,
      signal,
    });
  },
};
