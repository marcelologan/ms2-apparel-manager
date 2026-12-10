import { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from '../types/AppError';
import {
  AuthenticatedUser,
  isSector,
  isUserRole,
  Sector,
} from '../types/user';

function extractBearerToken(authorizationHeader: string | undefined): string {
  if (!authorizationHeader) {
    throw new AppError(
      'Token de autenticação ausente.',
      401,
      'UNAUTHORIZED',
    );
  }

  const parts = authorizationHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer' || !parts[1]) {
    throw new AppError(
      'Formato de autorização inválido.',
      401,
      'UNAUTHORIZED',
    );
  }

  return parts[1];
}

function parseAuthenticatedPayload(payload: unknown): AuthenticatedUser {
  if (typeof payload !== 'object' || payload === null) {
    throw new AppError('Token inválido.', 401, 'INVALID_TOKEN');
  }

  const record = payload as {
    id?: unknown;
    role?: unknown;
    sector?: unknown;
  };

  if (
    typeof record.id !== 'number' ||
    !Number.isInteger(record.id) ||
    record.id <= 0
  ) {
    throw new AppError('Token inválido.', 401, 'INVALID_TOKEN');
  }

  if (!isUserRole(record.role)) {
    throw new AppError('Token inválido.', 401, 'INVALID_TOKEN');
  }

  let sector: Sector | null = null;
  if (record.sector !== null && record.sector !== undefined) {
    if (!isSector(record.sector)) {
      throw new AppError('Token inválido.', 401, 'INVALID_TOKEN');
    }
    sector = record.sector;
  }

  if (record.role === 'SUPERVISOR' && sector === null) {
    throw new AppError('Token inválido.', 401, 'INVALID_TOKEN');
  }

  if (record.role !== 'SUPERVISOR' && sector !== null) {
    throw new AppError('Token inválido.', 401, 'INVALID_TOKEN');
  }

  return {
    id: record.id,
    role: record.role,
    sector,
  };
}

export const ensureAuthenticated: RequestHandler = (req, _res, next) => {
  try {
    const token = extractBearerToken(req.headers.authorization);
    const decoded = jwt.verify(token, env.jwtSecret);
    req.user = parseAuthenticatedPayload(decoded);
    next();
  } catch (error: unknown) {
    if (error instanceof AppError) {
      next(error);
      return;
    }

    next(new AppError('Sessão inválida ou expirada.', 401, 'INVALID_TOKEN'));
  }
};
