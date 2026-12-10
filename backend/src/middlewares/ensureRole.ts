import { RequestHandler } from 'express';
import { AppError } from '../types/AppError';
import { UserRole } from '../types/user';

export function ensureRole(...allowedRoles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      next(
        new AppError(
          'Autenticação obrigatória para acessar este recurso.',
          401,
          'UNAUTHORIZED',
        ),
      );
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(
        new AppError(
          'Você não tem permissão para acessar este recurso.',
          403,
          'FORBIDDEN',
        ),
      );
      return;
    }

    next();
  };
}
