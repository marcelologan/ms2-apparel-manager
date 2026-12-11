import { NextFunction, Request, Response } from 'express';
import {
  CreateReferenceDto,
  UpdateReferenceDto,
} from '../dtos/reference.dto';
import { referenceService } from '../services/reference.service';
import { AppError } from '../types/AppError';

function parseReferenceId(rawId: string | string[] | undefined): number {
  if (typeof rawId !== 'string' || !/^\d+$/.test(rawId)) {
    throw new AppError(
      'ID de referência inválido.',
      400,
      'VALIDATION_ERROR',
    );
  }

  const parsed = Number.parseInt(rawId, 10);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new AppError(
      'ID de referência inválido.',
      400,
      'VALIDATION_ERROR',
    );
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

function parseSearchQuery(rawValue: unknown): string | undefined {
  if (rawValue === undefined) {
    return undefined;
  }

  if (typeof rawValue !== 'string') {
    throw new AppError(
      'Parâmetro search deve ser uma string.',
      400,
      'VALIDATION_ERROR',
    );
  }

  return rawValue;
}

function parsePriceValue(rawValue: unknown, fieldLabel: string): number {
  if (typeof rawValue !== 'number' || !Number.isFinite(rawValue)) {
    throw new AppError(
      `${fieldLabel} deve ser um número válido.`,
      400,
      'VALIDATION_ERROR',
    );
  }

  return rawValue;
}

function parseOptionalTechnicalNotes(
  rawValue: unknown,
): string | null | undefined {
  if (rawValue === undefined) {
    return undefined;
  }

  if (rawValue === null) {
    return null;
  }

  if (typeof rawValue !== 'string') {
    throw new AppError(
      'Observações técnicas devem ser um texto.',
      400,
      'VALIDATION_ERROR',
    );
  }

  return rawValue;
}

function parseCreateReferenceBody(body: unknown): CreateReferenceDto {
  if (typeof body !== 'object' || body === null) {
    throw new AppError('Payload inválido.', 400, 'VALIDATION_ERROR');
  }

  const record = body as {
    code?: unknown;
    name?: unknown;
    category?: unknown;
    costPrice?: unknown;
    salePrice?: unknown;
    technicalNotes?: unknown;
  };

  if (
    typeof record.code !== 'string' ||
    typeof record.name !== 'string' ||
    typeof record.category !== 'string'
  ) {
    throw new AppError(
      'Código, nome e categoria são obrigatórios.',
      400,
      'VALIDATION_ERROR',
    );
  }

  const costPrice = parsePriceValue(record.costPrice, 'Preço de custo');
  const salePrice = parsePriceValue(record.salePrice, 'Preço de venda');
  const technicalNotes = parseOptionalTechnicalNotes(record.technicalNotes);

  return {
    code: record.code,
    name: record.name,
    category: record.category,
    costPrice,
    salePrice,
    technicalNotes,
  };
}

function parseUpdateReferenceBody(body: unknown): UpdateReferenceDto {
  if (typeof body !== 'object' || body === null) {
    throw new AppError('Payload inválido.', 400, 'VALIDATION_ERROR');
  }

  const record = body as {
    code?: unknown;
    name?: unknown;
    category?: unknown;
    costPrice?: unknown;
    salePrice?: unknown;
    technicalNotes?: unknown;
    isActive?: unknown;
  };

  const dto: UpdateReferenceDto = {};

  if (record.code !== undefined) {
    if (typeof record.code !== 'string') {
      throw new AppError(
        'Código deve ser uma string.',
        400,
        'VALIDATION_ERROR',
      );
    }
    dto.code = record.code;
  }

  if (record.name !== undefined) {
    if (typeof record.name !== 'string') {
      throw new AppError(
        'Nome deve ser uma string.',
        400,
        'VALIDATION_ERROR',
      );
    }
    dto.name = record.name;
  }

  if (record.category !== undefined) {
    if (typeof record.category !== 'string') {
      throw new AppError(
        'Categoria deve ser uma string.',
        400,
        'VALIDATION_ERROR',
      );
    }
    dto.category = record.category;
  }

  if (record.costPrice !== undefined) {
    dto.costPrice = parsePriceValue(record.costPrice, 'Preço de custo');
  }

  if (record.salePrice !== undefined) {
    dto.salePrice = parsePriceValue(record.salePrice, 'Preço de venda');
  }

  if (record.technicalNotes !== undefined) {
    dto.technicalNotes = parseOptionalTechnicalNotes(record.technicalNotes);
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

export const referenceController = {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError(
          'Autenticação obrigatória.',
          401,
          'UNAUTHORIZED',
        );
      }

      const search = parseSearchQuery(req.query.search);
      const isActive = parseIsActiveQuery(req.query.isActive);
      const references = await referenceService.list(
        { search, isActive },
        req.user.role,
      );
      res.status(200).json(references);
    } catch (error: unknown) {
      next(error);
    }
  },

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError(
          'Autenticação obrigatória.',
          401,
          'UNAUTHORIZED',
        );
      }

      const payload = parseCreateReferenceBody(req.body);
      const created = await referenceService.create(payload, req.user.id);
      res.status(201).json(created);
    } catch (error: unknown) {
      next(error);
    }
  },

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError(
          'Autenticação obrigatória.',
          401,
          'UNAUTHORIZED',
        );
      }

      const id = parseReferenceId(req.params.id);
      const payload = parseUpdateReferenceBody(req.body);
      const updated = await referenceService.update(id, payload);
      res.status(200).json(updated);
    } catch (error: unknown) {
      next(error);
    }
  },
};
