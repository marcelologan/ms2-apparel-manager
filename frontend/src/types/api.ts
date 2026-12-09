export interface ApiErrorDetail {
  message: string;
  code?: string;
}

export interface ApiErrorResponse {
  error: ApiErrorDetail;
}

export interface HealthCheckResponse {
  status: 'ok' | 'error';
  database: 'connected' | 'disconnected';
  timestamp: string;
}
