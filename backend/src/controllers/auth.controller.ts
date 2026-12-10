import { NextFunction, Request, Response } from 'express';
import { authService } from '../services/auth.service';
import { AppError } from '../types/AppError';

function parseLoginPayload(body: unknown): {
  email: string;
  password: string;
} {
  if (typeof body !== 'object' || body === null) {
    throw new AppError(
      'Payload inválido para autenticação.',
      400,
      'VALIDATION_ERROR',
    );
  }

  const record = body as { email?: unknown; password?: unknown };
  if (typeof record.email !== 'string' || typeof record.password !== 'string') {
    throw new AppError(
      'E-mail e senha são obrigatórios.',
      400,
      'VALIDATION_ERROR',
    );
  }

  return {
    email: record.email,
    password: record.password,
  };
}

export const authController = {
  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload = parseLoginPayload(req.body);
      const result = await authService.login(payload);
      res.status(200).json(result);
    } catch (error: unknown) {
      next(error);
    }
  },
};
