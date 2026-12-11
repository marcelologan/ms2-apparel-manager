import { NextFunction, Request, Response } from 'express';
import { dashboardService } from '../services/dashboard.service';
import { AppError } from '../types/AppError';

function parseOptionalStringQuery(
  rawValue: unknown,
  paramName: string,
): string | undefined {
  if (rawValue === undefined || rawValue === '') {
    return undefined;
  }

  if (typeof rawValue !== 'string') {
    throw new AppError(
      `Parâmetro ${paramName} deve ser uma string.`,
      400,
      'VALIDATION_ERROR',
    );
  }

  const trimmed = rawValue.trim();
  return trimmed ? trimmed : undefined;
}

export const dashboardController = {
  async getMetrics(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError(
          'Autenticação obrigatória.',
          401,
          'UNAUTHORIZED',
        );
      }

      const scope = parseOptionalStringQuery(req.query.scope, 'scope');
      const sector = parseOptionalStringQuery(req.query.sector, 'sector');

      const metrics = await dashboardService.getMetrics(req.user, {
        scope,
        sector,
      });

      res.status(200).json(metrics);
    } catch (error: unknown) {
      next(error);
    }
  },
};
