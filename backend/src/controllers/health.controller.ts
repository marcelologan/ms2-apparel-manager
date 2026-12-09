import { NextFunction, Request, Response } from 'express';
import { healthService } from '../services/health.service';

export const healthController = {
  async check(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await healthService.check();
      const statusCode = result.status === 'ok' ? 200 : 503;
      res.status(statusCode).json(result);
    } catch (error: unknown) {
      next(error);
    }
  },
};
