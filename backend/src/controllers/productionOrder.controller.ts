import { NextFunction, Request, Response } from 'express';
import {
  CancelOrderDto,
  CreateOrderDto,
  CreateOrderItemDto,
  CreateOrderNoteDto,
  TransitionOrderStageDto,
} from '../dtos/order.dto';
import { productionOrderService } from '../services/productionOrder.service';
import { AppError } from '../types/AppError';
import { isOrderStatus, OrderStatus } from '../types/order';

function parseOrderId(rawId: string | string[] | undefined): number {
  if (typeof rawId !== 'string' || !/^\d+$/.test(rawId)) {
    throw new AppError(
      'ID da Ordem de Produção inválido.',
      400,
      'VALIDATION_ERROR',
    );
  }

  const parsed = Number.parseInt(rawId, 10);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new AppError(
      'ID da Ordem de Produção inválido.',
      400,
      'VALIDATION_ERROR',
    );
  }

  return parsed;
}

function parseStatusQuery(rawValue: unknown): OrderStatus | undefined {
  if (rawValue === undefined || rawValue === '') {
    return undefined;
  }

  if (!isOrderStatus(rawValue)) {
    throw new AppError(
      'Parâmetro status inválido para Ordem de Produção.',
      400,
      'VALIDATION_ERROR',
    );
  }

  return rawValue;
}

function parseReferenceIdQuery(rawValue: unknown): number | undefined {
  if (rawValue === undefined || rawValue === '') {
    return undefined;
  }

  if (typeof rawValue !== 'string' || !/^\d+$/.test(rawValue)) {
    throw new AppError(
      'Parâmetro referenceId deve ser um inteiro positivo.',
      400,
      'VALIDATION_ERROR',
    );
  }

  const parsed = Number.parseInt(rawValue, 10);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new AppError(
      'Parâmetro referenceId deve ser um inteiro positivo.',
      400,
      'VALIDATION_ERROR',
    );
  }

  return parsed;
}

function parseOverdueQuery(rawValue: unknown): boolean | undefined {
  if (rawValue === undefined || rawValue === '') {
    return undefined;
  }

  if (rawValue === 'true') {
    return true;
  }

  if (rawValue === 'false') {
    return false;
  }

  throw new AppError(
    'Parâmetro overdue deve ser "true" ou "false".',
    400,
    'VALIDATION_ERROR',
  );
}

function parseSearchQuery(rawValue: unknown): string | undefined {
  if (rawValue === undefined || rawValue === '') {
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

function parseOptionalNotes(rawValue: unknown): string | null | undefined {
  if (rawValue === undefined) {
    return undefined;
  }

  if (rawValue === null) {
    return null;
  }

  if (typeof rawValue !== 'string') {
    throw new AppError(
      'Observações iniciais devem ser um texto.',
      400,
      'VALIDATION_ERROR',
    );
  }

  return rawValue;
}

function parseCreateOrderItems(rawItems: unknown): CreateOrderItemDto[] {
  if (!Array.isArray(rawItems)) {
    throw new AppError(
      'A grade da OP (items) deve ser uma lista.',
      400,
      'VALIDATION_ERROR',
    );
  }

  return rawItems.map((rawItem) => {
    if (typeof rawItem !== 'object' || rawItem === null) {
      throw new AppError(
        'Cada item da grade deve ser um objeto válido.',
        400,
        'VALIDATION_ERROR',
      );
    }

    const item = rawItem as {
      color?: unknown;
      size?: unknown;
      quantity?: unknown;
    };

    if (typeof item.color !== 'string' || typeof item.size !== 'string') {
      throw new AppError(
        'Cada item da grade deve informar cor e tamanho em texto.',
        400,
        'VALIDATION_ERROR',
      );
    }

    if (typeof item.quantity !== 'number' || !Number.isFinite(item.quantity)) {
      throw new AppError(
        'A quantidade de cada item da grade deve ser um número válido.',
        400,
        'VALIDATION_ERROR',
      );
    }

    return {
      color: item.color,
      size: item.size,
      quantity: item.quantity,
    };
  });
}

function parseCreateOrderBody(body: unknown): CreateOrderDto {
  if (typeof body !== 'object' || body === null) {
    throw new AppError('Payload inválido.', 400, 'VALIDATION_ERROR');
  }

  const record = body as {
    referenceId?: unknown;
    dueDate?: unknown;
    notes?: unknown;
    items?: unknown;
  };

  if (
    typeof record.referenceId !== 'number' ||
    !Number.isFinite(record.referenceId)
  ) {
    throw new AppError(
      'ID da referência é obrigatório e deve ser numérico.',
      400,
      'VALIDATION_ERROR',
    );
  }

  if (typeof record.dueDate !== 'string') {
    throw new AppError(
      'Prazo de entrega (dueDate) é obrigatório.',
      400,
      'VALIDATION_ERROR',
    );
  }

  const notes = parseOptionalNotes(record.notes);
  const items = parseCreateOrderItems(record.items);

  return {
    referenceId: record.referenceId,
    dueDate: record.dueDate,
    notes,
    items,
  };
}

function parseOptionalReason(rawValue: unknown): string | null | undefined {
  if (rawValue === undefined) {
    return undefined;
  }

  if (rawValue === null) {
    return null;
  }

  if (typeof rawValue !== 'string') {
    throw new AppError(
      'Justificativa deve ser um texto.',
      400,
      'VALIDATION_ERROR',
    );
  }

  return rawValue;
}

function parseOptionalQuantity(
  rawValue: unknown,
  fieldLabel: string,
): number | undefined {
  if (rawValue === undefined) {
    return undefined;
  }

  if (typeof rawValue !== 'number' || !Number.isFinite(rawValue)) {
    throw new AppError(
      `${fieldLabel} deve ser um número válido.`,
      400,
      'VALIDATION_ERROR',
    );
  }

  return rawValue;
}

function parseTransitionStageBody(body: unknown): TransitionOrderStageDto {
  if (typeof body !== 'object' || body === null) {
    throw new AppError('Payload inválido.', 400, 'VALIDATION_ERROR');
  }

  const record = body as {
    targetStatus?: unknown;
    reason?: unknown;
    approvedQty?: unknown;
    secondQualityQty?: unknown;
    lossQty?: unknown;
  };

  if (!isOrderStatus(record.targetStatus)) {
    throw new AppError(
      'Etapa de destino (targetStatus) inválida.',
      400,
      'VALIDATION_ERROR',
    );
  }

  return {
    targetStatus: record.targetStatus,
    reason: parseOptionalReason(record.reason),
    approvedQty: parseOptionalQuantity(
      record.approvedQty,
      'Quantidade de 1ª qualidade (approvedQty)',
    ),
    secondQualityQty: parseOptionalQuantity(
      record.secondQualityQty,
      'Quantidade de 2ª qualidade (secondQualityQty)',
    ),
    lossQty: parseOptionalQuantity(
      record.lossQty,
      'Quantidade de perda (lossQty)',
    ),
  };
}

function parseCreateOrderNoteBody(body: unknown): CreateOrderNoteDto {
  if (typeof body !== 'object' || body === null) {
    throw new AppError('Payload inválido.', 400, 'VALIDATION_ERROR');
  }

  const record = body as { content?: unknown };
  if (typeof record.content !== 'string') {
    throw new AppError(
      'O conteúdo da ocorrência é obrigatório.',
      400,
      'VALIDATION_ERROR',
    );
  }

  return { content: record.content };
}

function parseCancelOrderBody(body: unknown): CancelOrderDto {
  if (typeof body !== 'object' || body === null) {
    throw new AppError('Payload inválido.', 400, 'VALIDATION_ERROR');
  }

  const record = body as { reason?: unknown };
  if (typeof record.reason !== 'string') {
    throw new AppError(
      'O motivo do cancelamento é obrigatório.',
      400,
      'VALIDATION_ERROR',
    );
  }

  return { reason: record.reason };
}

export const productionOrderController = {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError(
          'Autenticação obrigatória.',
          401,
          'UNAUTHORIZED',
        );
      }

      const status = parseStatusQuery(req.query.status);
      const referenceId = parseReferenceIdQuery(req.query.referenceId);
      const overdue = parseOverdueQuery(req.query.overdue);
      const search = parseSearchQuery(req.query.search);

      const orders = await productionOrderService.list(
        { status, referenceId, overdue, search },
        req.user,
      );

      res.status(200).json(orders);
    } catch (error: unknown) {
      next(error);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError(
          'Autenticação obrigatória.',
          401,
          'UNAUTHORIZED',
        );
      }

      const orderId = parseOrderId(req.params.id);
      const detail = await productionOrderService.getById(orderId, req.user);
      res.status(200).json(detail);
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

      const payload = parseCreateOrderBody(req.body);
      const created = await productionOrderService.create(payload, req.user);
      res.status(201).json(created);
    } catch (error: unknown) {
      next(error);
    }
  },

  async transitionStage(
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

      const orderId = parseOrderId(req.params.id);
      const payload = parseTransitionStageBody(req.body);
      const updated = await productionOrderService.transitionStage(
        orderId,
        payload,
        req.user,
      );
      res.status(200).json(updated);
    } catch (error: unknown) {
      next(error);
    }
  },

  async addNote(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError(
          'Autenticação obrigatória.',
          401,
          'UNAUTHORIZED',
        );
      }

      const orderId = parseOrderId(req.params.id);
      const payload = parseCreateOrderNoteBody(req.body);
      const createdNote = await productionOrderService.addNote(
        orderId,
        payload,
        req.user,
      );
      res.status(201).json(createdNote);
    } catch (error: unknown) {
      next(error);
    }
  },

  async cancel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError(
          'Autenticação obrigatória.',
          401,
          'UNAUTHORIZED',
        );
      }

      const orderId = parseOrderId(req.params.id);
      const payload = parseCancelOrderBody(req.body);
      const canceledOrder = await productionOrderService.cancel(
        orderId,
        payload,
        req.user,
      );
      res.status(200).json(canceledOrder);
    } catch (error: unknown) {
      next(error);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError(
          'Autenticação obrigatória.',
          401,
          'UNAUTHORIZED',
        );
      }

      const orderId = parseOrderId(req.params.id);
      await productionOrderService.deletePlanned(orderId, req.user);
      res.status(204).send();
    } catch (error: unknown) {
      next(error);
    }
  },
};
