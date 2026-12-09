export interface HealthCheckResponseDto {
  status: 'ok' | 'error';
  database: 'connected' | 'disconnected';
  timestamp: string;
}
