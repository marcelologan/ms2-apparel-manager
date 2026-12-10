import { NextFunction, Request, Response } from 'express';
import { CreateUserDto, UpdateUserDto } from '../dtos/user.dto';
import { userService } from '../services/user.service';
import { AppError } from '../types/AppError';
import { isSector, isUserRole, Sector } from '../types/user';

function parseUserId(rawId: string | string[] | undefined): number {
  if (typeof rawId !== 'string' || !/^\d+$/.test(rawId)) {
    throw new AppError('ID de usuário inválido.', 400, 'VALIDATION_ERROR');
  }

  const parsed = Number.parseInt(rawId, 10);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new AppError('ID de usuário inválido.', 400, 'VALIDATION_ERROR');
  }

  return parsed;
}

function parseIsActiveQuery(rawValue: unknown): boolean | undefined {
  if (rawValue === undefined) {
    return undefined;
  }

  if (rawValue === 'true') {
    return true;
  }

  if (rawValue === 'false') {
    return false;
  }

  throw new AppError(
    'Parâmetro isActive deve ser "true" ou "false".',
    400,
    'VALIDATION_ERROR',
  );
}

function parseOptionalSector(rawSector: unknown): Sector | null {
  if (rawSector === null || rawSector === undefined || rawSector === '') {
    return null;
  }

  if (!isSector(rawSector)) {
    throw new AppError(
      'Setor inválido. Valores permitidos: CORTE, COSTURA, ACABAMENTO, QUALIDADE ou EXPEDICAO.',
      400,
      'INVALID_SECTOR',
    );
  }

  return rawSector;
}

function parseCreateUserBody(body: unknown): CreateUserDto {
  if (typeof body !== 'object' || body === null) {
    throw new AppError('Payload inválido.', 400, 'VALIDATION_ERROR');
  }

  const record = body as {
    name?: unknown;
    email?: unknown;
    password?: unknown;
    role?: unknown;
    sector?: unknown;
  };

  if (
    typeof record.name !== 'string' ||
    typeof record.email !== 'string' ||
    typeof record.password !== 'string'
  ) {
    throw new AppError(
      'Nome, e-mail e senha são obrigatórios.',
      400,
      'VALIDATION_ERROR',
    );
  }

  if (!isUserRole(record.role)) {
    throw new AppError(
      'Perfil inválido. Valores permitidos: ADMIN, PCP ou SUPERVISOR.',
      400,
      'VALIDATION_ERROR',
    );
  }

  return {
    name: record.name,
    email: record.email,
    password: record.password,
    role: record.role,
    sector: parseOptionalSector(record.sector),
  };
}

function parseUpdateUserBody(body: unknown): UpdateUserDto {
  if (typeof body !== 'object' || body === null) {
    throw new AppError('Payload inválido.', 400, 'VALIDATION_ERROR');
  }

  const record = body as {
    name?: unknown;
    role?: unknown;
    sector?: unknown;
    isActive?: unknown;
  };

  const dto: UpdateUserDto = {};

  if (record.name !== undefined) {
    if (typeof record.name !== 'string') {
      throw new AppError('Nome deve ser uma string.', 400, 'VALIDATION_ERROR');
    }
    dto.name = record.name;
  }

  if (record.role !== undefined) {
    if (!isUserRole(record.role)) {
      throw new AppError(
        'Perfil inválido. Valores permitidos: ADMIN, PCP ou SUPERVISOR.',
        400,
        'VALIDATION_ERROR',
      );
    }
    dto.role = record.role;
  }

  if (record.sector !== undefined) {
    dto.sector = parseOptionalSector(record.sector);
  }

  if (record.isActive !== undefined) {
    if (typeof record.isActive !== 'boolean') {
      throw new AppError(
        'Campo isActive deve ser booleano.',
        400,
        'VALIDATION_ERROR',
      );
    }
    dto.isActive = record.isActive;
  }

  return dto;
}

export const userController = {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const isActive = parseIsActiveQuery(req.query.isActive);
      const users = await userService.list({ isActive });
      res.status(200).json(users);
    } catch (error: unknown) {
      next(error);
    }
  },

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload = parseCreateUserBody(req.body);
      const created = await userService.create(payload);
      res.status(201).json(created);
    } catch (error: unknown) {
      next(error);
    }
  },

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseUserId(req.params.id);
      const payload = parseUpdateUserBody(req.body);

      if (!req.user) {
        throw new AppError(
          'Autenticação obrigatória.',
          401,
          'UNAUTHORIZED',
        );
      }

      const updated = await userService.update(id, payload, req.user.id);
      res.status(200).json(updated);
    } catch (error: unknown) {
      next(error);
    }
  },
};
