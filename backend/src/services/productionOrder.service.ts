import { pool } from '../database/pool';
import {
  CreateOrderDto,
  CreateOrderItemDto,
  ListOrdersQueryDto,
  TransitionOrderStageDto,
} from '../dtos/order.dto';
import {
  CreateOrderItemRecord,
  productionOrderRepository,
  QualityClosureRecord,
} from '../repositories/productionOrder.repository';
import { referenceRepository } from '../repositories/reference.repository';
import { AppError } from '../types/AppError';
import {
  CreatedProductionOrderResponse,
  isLinearOrderStatus,
  isTerminalOrderStatus,
  LINEAR_ORDER_FLOW,
  ProductionOrder,
  ProductionOrderBase,
  ProductionOrderListItem,
} from '../types/order';
import { AuthenticatedUser, UserRole } from '../types/user';

const MAX_ITEM_QUANTITY = 1_000_000;
const MAX_PLANNED_TOTAL = 4_294_967_295;
const MAX_NOTES_LENGTH = 5000;
const MIN_REWORK_REASON_LENGTH = 10;
const MAX_REASON_LENGTH = 2000;

function isDuplicateEntryError(
  error: unknown,
): { isDuplicate: boolean; message: string } {
  if (typeof error !== 'object' || error === null) {
    return { isDuplicate: false, message: '' };
  }

  const candidate = error as { code?: unknown; message?: unknown };
  return {
    isDuplicate: candidate.code === 'ER_DUP_ENTRY',
    message: typeof candidate.message === 'string' ? candidate.message : '',
  };
}

function omitFinancialFields(order: ProductionOrder): ProductionOrderBase {
  return {
    id: order.id,
    orderCode: order.orderCode,
    referenceId: order.referenceId,
    reference: order.reference,
    status: order.status,
    dueDate: order.dueDate,
    isOverdue: order.isOverdue,
    plannedTotal: order.plannedTotal,
    approvedQty: order.approvedQty,
    secondQualityQty: order.secondQualityQty,
    lossQty: order.lossQty,
    notes: order.notes,
    cancelReason: order.cancelReason,
    createdBy: order.createdBy,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    completedAt: order.completedAt,
  };
}

function projectOrderForRole(
  order: ProductionOrder,
  role: UserRole,
): ProductionOrderListItem {
  if (role === 'ADMIN') {
    return order;
  }

  return omitFinancialFields(order);
}

function validateReferenceId(referenceId: number): number {
  if (!Number.isSafeInteger(referenceId) || referenceId <= 0) {
    throw new AppError(
      'Referência selecionada é inválida.',
      400,
      'VALIDATION_ERROR',
    );
  }

  return referenceId;
}

function validateDueDate(rawDueDate: string): string {
  const trimmed = rawDueDate.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    throw new AppError(
      'Prazo de entrega deve estar no formato YYYY-MM-DD.',
      400,
      'VALIDATION_ERROR',
    );
  }

  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new AppError(
      'Prazo de entrega informado não é uma data válida.',
      400,
      'VALIDATION_ERROR',
    );
  }

  return trimmed;
}

function validateNotes(rawNotes: string | null | undefined): string | null {
  if (rawNotes === null || rawNotes === undefined) {
    return null;
  }

  const trimmed = rawNotes.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.length > MAX_NOTES_LENGTH) {
    throw new AppError(
      `Observações iniciais devem ter no máximo ${MAX_NOTES_LENGTH} caracteres.`,
      400,
      'VALIDATION_ERROR',
    );
  }

  return trimmed;
}

function validateAndNormalizeItems(items: CreateOrderItemDto[]): {
  normalizedItems: CreateOrderItemRecord[];
  plannedTotal: number;
} {
  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError(
      'A grade da OP deve conter ao menos 1 item.',
      400,
      'VALIDATION_ERROR',
    );
  }

  const seenCombinations = new Set<string>();
  const normalizedItems: CreateOrderItemRecord[] = [];
  let plannedTotal = 0;

  for (const item of items) {
    const color = item.color.trim();
    if (color.length < 1 || color.length > 60) {
      throw new AppError(
        'Cada item da grade deve possuir uma cor entre 1 e 60 caracteres.',
        400,
        'VALIDATION_ERROR',
      );
    }

    const size = item.size.trim().toUpperCase();
    if (size.length < 1 || size.length > 20) {
      throw new AppError(
        'Cada item da grade deve possuir um tamanho entre 1 e 20 caracteres.',
        400,
        'VALIDATION_ERROR',
      );
    }

    if (
      !Number.isSafeInteger(item.quantity) ||
      item.quantity <= 0 ||
      item.quantity > MAX_ITEM_QUANTITY
    ) {
      throw new AppError(
        `A quantidade de cada item da grade deve ser um inteiro positivo até ${MAX_ITEM_QUANTITY}.`,
        400,
        'VALIDATION_ERROR',
      );
    }

    const combinationKey = `${color.toLowerCase()}::${size}`;
    if (seenCombinations.has(combinationKey)) {
      throw new AppError(
        'A grade não pode conter combinações duplicadas de cor e tamanho.',
        400,
        'DUPLICATE_GRADE_ITEM',
      );
    }

    seenCombinations.add(combinationKey);
    normalizedItems.push({
      color,
      size,
      quantity: item.quantity,
    });

    plannedTotal += item.quantity;
  }

  if (!Number.isSafeInteger(plannedTotal) || plannedTotal > MAX_PLANNED_TOTAL) {
    throw new AppError(
      'O total planejado da OP excede o limite suportado.',
      400,
      'VALIDATION_ERROR',
    );
  }

  return { normalizedItems, plannedTotal };
}

function normalizeOptionalReason(rawReason: string | null | undefined): string | null {
  if (rawReason === null || rawReason === undefined) {
    return null;
  }

  const trimmed = rawReason.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.length > MAX_REASON_LENGTH) {
    throw new AppError(
      `Justificativa deve ter no máximo ${MAX_REASON_LENGTH} caracteres.`,
      400,
      'VALIDATION_ERROR',
    );
  }

  return trimmed;
}

function validateClosureQuantity(
  value: number | undefined,
  fieldLabel: string,
): number {
  if (
    value === undefined ||
    !Number.isSafeInteger(value) ||
    value < 0 ||
    value > MAX_PLANNED_TOTAL
  ) {
    throw new AppError(
      `${fieldLabel} deve ser um número inteiro maior ou igual a zero.`,
      400,
      'VALIDATION_ERROR',
    );
  }

  return value;
}

function ensureNoQualityClosureFields(input: TransitionOrderStageDto): void {
  if (
    input.approvedQty !== undefined ||
    input.secondQualityQty !== undefined ||
    input.lossQty !== undefined
  ) {
    throw new AppError(
      'Quantidades de fechamento só podem ser informadas na transição QUALIDADE → EXPEDICAO.',
      400,
      'VALIDATION_ERROR',
    );
  }
}

export const productionOrderService = {
  async list(
    query: ListOrdersQueryDto,
    actor: AuthenticatedUser,
  ): Promise<ProductionOrderListItem[]> {
    let effectiveStatus = query.status;

    if (actor.role === 'SUPERVISOR') {
      if (!actor.sector) {
        throw new AppError(
          'Supervisor sem setor vinculado não pode consultar Ordens de Produção.',
          403,
          'FORBIDDEN',
        );
      }
      effectiveStatus = actor.sector;
    }

    const trimmedSearch = query.search?.trim();
    const orders = await productionOrderRepository.findAll({
      status: effectiveStatus,
      referenceId: query.referenceId,
      overdue: query.overdue,
      search: trimmedSearch ? trimmedSearch : undefined,
    });

    return orders.map((order) => projectOrderForRole(order, actor.role));
  },

  async create(
    input: CreateOrderDto,
    actor: AuthenticatedUser,
  ): Promise<CreatedProductionOrderResponse> {
    if (!Number.isInteger(actor.id) || actor.id <= 0) {
      throw new AppError('Usuário autenticado inválido.', 401, 'UNAUTHORIZED');
    }

    const referenceId = validateReferenceId(input.referenceId);
    const dueDate = validateDueDate(input.dueDate);
    const notes = validateNotes(input.notes);
    const { normalizedItems, plannedTotal } = validateAndNormalizeItems(
      input.items,
    );

    const connection = await pool.getConnection();
    let transactionStarted = false;

    try {
      await connection.beginTransaction();
      transactionStarted = true;

      const reference = await referenceRepository.findById(
        referenceId,
        connection,
      );

      if (!reference) {
        throw new AppError(
          'Referência não encontrada.',
          404,
          'REFERENCE_NOT_FOUND',
        );
      }

      if (!reference.isActive) {
        throw new AppError(
          'Não é permitido emitir OP para uma referência inativa.',
          409,
          'REFERENCE_INACTIVE',
        );
      }

      const year = new Date().getUTCFullYear();
      const sequence =
        await productionOrderRepository.getNextOrderSequenceForYear(
          year,
          connection,
        );
      const orderCode = `OP-${year}-${String(sequence).padStart(3, '0')}`;

      const orderId = await productionOrderRepository.createOrder(
        {
          orderCode,
          referenceId: reference.id,
          dueDate,
          plannedTotal,
          unitCost: reference.costPrice,
          unitSalePrice: reference.salePrice,
          notes,
          createdBy: actor.id,
        },
        connection,
      );

      await productionOrderRepository.createOrderItems(
        orderId,
        normalizedItems,
        connection,
      );

      await productionOrderRepository.createInitialStageHistory(
        {
          orderId,
          changedBy: actor.id,
        },
        connection,
      );

      const createdOrder = await productionOrderRepository.findById(
        orderId,
        connection,
      );
      if (!createdOrder) {
        throw new Error('Falha ao carregar Ordem de Produção recém-criada.');
      }

      const createdItems = await productionOrderRepository.findItemsByOrderId(
        orderId,
        connection,
      );

      await connection.commit();
      transactionStarted = false;

      return {
        ...projectOrderForRole(createdOrder, actor.role),
        items: createdItems,
      };
    } catch (error: unknown) {
      if (transactionStarted) {
        try {
          await connection.rollback();
        } catch {
          // Mantém o erro original como causa principal da falha
        }
      }

      const dup = isDuplicateEntryError(error);
      if (dup.isDuplicate) {
        if (dup.message.includes('uq_po_items_order_color_size')) {
          throw new AppError(
            'A grade não pode conter combinações duplicadas de cor e tamanho.',
            400,
            'DUPLICATE_GRADE_ITEM',
          );
        }

        if (dup.message.includes('uq_production_orders_code')) {
          throw new AppError(
            'Conflito na geração do código da Ordem de Produção. Tente novamente.',
            409,
            'ORDER_CODE_CONFLICT',
          );
        }
      }

      throw error;
    } finally {
      connection.release();
    }
  },

  async transitionStage(
    orderId: number,
    input: TransitionOrderStageDto,
    actor: AuthenticatedUser,
  ): Promise<ProductionOrderListItem> {
    if (!Number.isInteger(actor.id) || actor.id <= 0) {
      throw new AppError('Usuário autenticado inválido.', 401, 'UNAUTHORIZED');
    }

    if (actor.role === 'SUPERVISOR' && !actor.sector) {
      throw new AppError(
        'Supervisor sem setor vinculado não pode movimentar Ordens de Produção.',
        403,
        'FORBIDDEN',
      );
    }

    if (!Number.isSafeInteger(orderId) || orderId <= 0) {
      throw new AppError(
        'ID da Ordem de Produção inválido.',
        400,
        'VALIDATION_ERROR',
      );
    }

    if (input.targetStatus === 'CANCELADA') {
      throw new AppError(
        'Cancelamento de OP deve ser realizado pela rota específica de cancelamento.',
        400,
        'INVALID_STAGE_TRANSITION',
      );
    }

    const connection = await pool.getConnection();
    let transactionStarted = false;

    try {
      await connection.beginTransaction();
      transactionStarted = true;

      const order = await productionOrderRepository.findByIdForUpdate(
        orderId,
        connection,
      );

      if (!order) {
        throw new AppError(
          'Ordem de Produção não encontrada.',
          404,
          'ORDER_NOT_FOUND',
        );
      }

      if (actor.role === 'SUPERVISOR' && order.status !== actor.sector) {
        throw new AppError(
          'Supervisor só pode movimentar Ordens de Produção que estejam no seu setor.',
          403,
          'FORBIDDEN',
        );
      }

      if (isTerminalOrderStatus(order.status)) {
        throw new AppError(
          `Ordens de Produção em estado terminal (${order.status}) não podem ser movimentadas.`,
          409,
          'ORDER_TERMINAL_STATUS',
        );
      }

      if (input.targetStatus === order.status) {
        throw new AppError(
          'A Ordem de Produção já está na etapa de destino informada.',
          400,
          'INVALID_STAGE_TRANSITION',
        );
      }

      if (
        !isLinearOrderStatus(order.status) ||
        !isLinearOrderStatus(input.targetStatus)
      ) {
        throw new AppError(
          'Transição de etapa inválida para esta Ordem de Produção.',
          400,
          'INVALID_STAGE_TRANSITION',
        );
      }

      const currentIndex = LINEAR_ORDER_FLOW.indexOf(order.status);
      const targetIndex = LINEAR_ORDER_FLOW.indexOf(input.targetStatus);

      let isRework = false;
      let normalizedReason: string | null = null;
      let qualityClosure: QualityClosureRecord | undefined;

      if (targetIndex > currentIndex) {
        if (targetIndex !== currentIndex + 1) {
          throw new AppError(
            `Não é permitido pular etapas (${order.status} → ${input.targetStatus}).`,
            400,
            'INVALID_STAGE_TRANSITION',
          );
        }

        if (
          order.status === 'PLANEJADA' &&
          actor.role !== 'ADMIN' &&
          actor.role !== 'PCP'
        ) {
          throw new AppError(
            'Apenas ADMIN ou PCP podem liberar uma OP de PLANEJADA para CORTE.',
            403,
            'FORBIDDEN',
          );
        }

        normalizedReason = normalizeOptionalReason(input.reason);

        if (order.status === 'QUALIDADE' && input.targetStatus === 'EXPEDICAO') {
          const approvedQty = validateClosureQuantity(
            input.approvedQty,
            'Quantidade de 1ª qualidade (approvedQty)',
          );
          const secondQualityQty = validateClosureQuantity(
            input.secondQualityQty,
            'Quantidade de 2ª qualidade (secondQualityQty)',
          );
          const lossQty = validateClosureQuantity(
            input.lossQty,
            'Quantidade de perda (lossQty)',
          );

          const closureSum = approvedQty + secondQualityQty + lossQty;
          if (closureSum !== order.plannedTotal) {
            throw new AppError(
              `A soma do fechamento (${closureSum}) deve ser exatamente igual ao total planejado (${order.plannedTotal}).`,
              400,
              'QUALITY_CLOSURE_MISMATCH',
            );
          }

          qualityClosure = {
            approvedQty,
            secondQualityQty,
            lossQty,
          };
        } else {
          ensureNoQualityClosureFields(input);
        }
      } else {
        if (input.targetStatus === 'PLANEJADA') {
          throw new AppError(
            'Não é permitido retroceder uma Ordem de Produção para PLANEJADA.',
            400,
            'INVALID_REWORK_TARGET',
          );
        }

        ensureNoQualityClosureFields(input);
        normalizedReason = normalizeOptionalReason(input.reason);

        if (
          !normalizedReason ||
          normalizedReason.length < MIN_REWORK_REASON_LENGTH
        ) {
          throw new AppError(
            `Retrocesso por retrabalho exige justificativa com pelo menos ${MIN_REWORK_REASON_LENGTH} caracteres.`,
            400,
            'VALIDATION_ERROR',
          );
        }

        isRework = true;
      }

      await productionOrderRepository.updateStage(
        {
          orderId,
          status: input.targetStatus,
          qualityClosure,
        },
        connection,
      );

      await productionOrderRepository.createStageHistoryEntry(
        {
          orderId,
          fromStatus: order.status,
          toStatus: input.targetStatus,
          isRework,
          reason: normalizedReason,
          changedBy: actor.id,
        },
        connection,
      );

      const updatedOrder = await productionOrderRepository.findById(
        orderId,
        connection,
      );
      if (!updatedOrder) {
        throw new Error('Falha ao carregar Ordem de Produção após transição.');
      }

      await connection.commit();
      transactionStarted = false;

      return projectOrderForRole(updatedOrder, actor.role);
    } catch (error: unknown) {
      if (transactionStarted) {
        try {
          await connection.rollback();
        } catch {
          // Mantém o erro original como causa principal da falha
        }
      }

      throw error;
    } finally {
      connection.release();
    }
  },
};
