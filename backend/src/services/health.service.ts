import { HealthCheckResponseDto } from '../dtos/health.dto';
import { healthRepository } from '../repositories/health.repository';

export const healthService = {
  async check(): Promise<HealthCheckResponseDto> {
    try {
      await healthRepository.ping();
      return {
        status: 'ok',
        database: 'connected',
        timestamp: new Date().toISOString(),
      };
    } catch {
      return {
        status: 'error',
        database: 'disconnected',
        timestamp: new Date().toISOString(),
      };
    }
  },
};
