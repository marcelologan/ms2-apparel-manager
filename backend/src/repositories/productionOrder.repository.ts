import { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../database/pool';
import { ListOrdersQueryDto } from '../dtos/order.dto';
import {
  OrderNote,
  OrderStatus,
  ProductionOrder,
  ProductionOrderItem,
  StageHistoryEntry,
} from '../types/order';

interface ProductionOrderRow extends RowDataPacket {
  id: number;
  order_code: string;
  reference_id: number;
  reference_code: string;
  reference_name: string;
  reference_category: string;
  status: OrderStatus;
  due_date: string;
  is_overdue: number | boolean;
  planned_total: number;
  unit_cost: string | number;
  unit_sale_price: string | number;
  approved_qty: number | null;
  second_quality_qty: number | null;
  loss_qty: number | null;
  notes: string | null;
  cancel_reason: string | null;
  created_by: number;
  created_at: Date | string;
  updated_at: Date | string;
  completed_at: Date | string | null;
}

interface ProductionOrderItemRow extends RowDataPacket {
  id: number;
  order_id: number;
  color: string;
  size: string;
  quantity: number;
}

interface MaxSequenceRow extends RowDataPacket {
  max_seq: number | string | null;
}

interface StageHistoryRow extends RowDataPacket {
  id: number;
  order_id: number;
  from_status: OrderStatus | null;
  to_status: OrderStatus;
  is_rework: number | boolean;
  reason: string | null;
  changed_by: number;
  changed_by_name: string;
  created_at: Date | string;
}

interface OrderNoteRow extends RowDataPacket {
  id: number;
  order_id: number;
  stage_at_time: OrderStatus;
  content: string;
  created_by: number;
  created_by_name: string;
  created_at: Date | string;
}

export interface CreateProductionOrderRecord {
  orderCode: string;
  referenceId: number;
  dueDate: string;
  plannedTotal: number;
  unitCost: number;
  unitSalePrice: number;
  notes: string | null;
  createdBy: number;
}

export interface CreateOrderItemRecord {
  color: string;
  size: string;
  quantity: number;
}

export interface QualityClosureRecord {
  approvedQty: number;
  secondQualityQty: number;
  lossQty: number;
}

export interface UpdateOrderStageRecord {
  orderId: number;
  status: OrderStatus;
  qualityClosure?: QualityClosureRecord;
}

export interface CreateStageHistoryRecord {
  orderId: number;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  isRework: boolean;
  reason: string | null;
  changedBy: number;
}

type SqlExecutor = Pick<PoolConnection, 'query'>;

function getExecutor(connection?: PoolConnection): SqlExecutor {
  return connection ?? pool;
}

function toIsoString(value: Date | string): string {
  return value instanceof Date
    ? value.toISOString()
    : new Date(value).toISOString();
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

function mapRowToProductionOrder(row: ProductionOrderRow): ProductionOrder {
  return {
    id: row.id,
    orderCode: row.order_code,
    referenceId: row.reference_id,
    reference: {
      id: row.reference_id,
      code: row.reference_code,
      name: row.reference_name,
      category: row.reference_category,
    },
    status: row.status,
    dueDate: row.due_date,
    isOverdue: Boolean(row.is_overdue),
    plannedTotal: Number(row.planned_total),
    unitCost: Number(row.unit_cost),
    unitSalePrice: Number(row.unit_sale_price),
    approvedQty: row.approved_qty !== null ? Number(row.approved_qty) : null,
    secondQualityQty:
      row.second_quality_qty !== null ? Number(row.second_quality_qty) : null,
    lossQty: row.loss_qty !== null ? Number(row.loss_qty) : null,
    notes: row.notes ?? null,
    cancelReason: row.cancel_reason ?? null,
    createdBy: row.created_by,
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
    completedAt: row.completed_at ? toIsoString(row.completed_at) : null,
  };
}

function mapRowToProductionOrderItem(
  row: ProductionOrderItemRow,
): ProductionOrderItem {
  return {
    id: row.id,
    orderId: row.order_id,
    color: row.color,
    size: row.size,
    quantity: Number(row.quantity),
  };
}

function mapRowToStageHistoryEntry(row: StageHistoryRow): StageHistoryEntry {
  return {
    id: row.id,
    orderId: row.order_id,
    fromStatus: row.from_status ?? null,
    toStatus: row.to_status,
    isRework: Boolean(row.is_rework),
    reason: row.reason ?? null,
    changedBy: row.changed_by,
    changedByName: row.changed_by_name,
    createdAt: toIsoString(row.created_at),
  };
}

function mapRowToOrderNote(row: OrderNoteRow): OrderNote {
  return {
    id: row.id,
    orderId: row.order_id,
    stageAtTime: row.stage_at_time,
    content: row.content,
    createdBy: row.created_by,
    createdByName: row.created_by_name,
    createdAt: toIsoString(row.created_at),
  };
}

const BASE_ORDER_SELECT = `
  SELECT
    po.id,
    po.order_code,
    po.reference_id,
    pr.code AS reference_code,
    pr.name AS reference_name,
    pr.category AS reference_category,
    po.status,
    DATE_FORMAT(po.due_date, '%Y-%m-%d') AS due_date,
    CASE
      WHEN po.due_date < CURDATE() AND po.status NOT IN ('EXPEDICAO', 'CANCELADA')
      THEN 1
      ELSE 0
    END AS is_overdue,
    po.planned_total,
    po.unit_cost,
    po.unit_sale_price,
    po.approved_qty,
    po.second_quality_qty,
    po.loss_qty,
    po.notes,
    po.cancel_reason,
    po.created_by,
    po.created_at,
    po.updated_at,
    po.completed_at
  FROM production_orders po
  INNER JOIN product_references pr ON pr.id = po.reference_id
`;

export const productionOrderRepository = {
  async findAll(
    query: ListOrdersQueryDto = {},
    connection?: PoolConnection,
  ): Promise<ProductionOrder[]> {
    const executor = getExecutor(connection);
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (query.status !== undefined) {
      conditions.push('po.status = ?');
      params.push(query.status);
    }

    if (query.referenceId !== undefined) {
      conditions.push('po.reference_id = ?');
      params.push(query.referenceId);
    }

    if (query.overdue === true) {
      conditions.push(
        "po.due_date < CURDATE() AND po.status NOT IN ('EXPEDICAO', 'CANCELADA')",
      );
    } else if (query.overdue === false) {
      conditions.push(
        "(po.due_date >= CURDATE() OR po.status IN ('EXPEDICAO', 'CANCELADA'))",
      );
    }

    const trimmedSearch = query.search?.trim();
    if (trimmedSearch) {
      const pattern = `%${escapeLikePattern(trimmedSearch)}%`;
      conditions.push(
        "(po.order_code LIKE ? ESCAPE '\\\\' OR pr.code LIKE ? ESCAPE '\\\\' OR pr.name LIKE ? ESCAPE '\\\\')",
      );
      params.push(pattern, pattern, pattern);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await executor.query<ProductionOrderRow[]>(
      `${BASE_ORDER_SELECT}
       ${whereClause}
       ORDER BY po.created_at DESC, po.id DESC`,
      params,
    );

    return rows.map(mapRowToProductionOrder);
  },

  async findById(
    id: number,
    connection?: PoolConnection,
  ): Promise<ProductionOrder | null> {
    const executor = getExecutor(connection);
    const [rows] = await executor.query<ProductionOrderRow[]>(
      `${BASE_ORDER_SELECT}
       WHERE po.id = ?
       LIMIT 1`,
      [id],
    );

    const row = rows[0];
    return row ? mapRowToProductionOrder(row) : null;
  },

  async findByIdForUpdate(
    id: number,
    connection: PoolConnection,
  ): Promise<ProductionOrder | null> {
    const [lockedRows] = await connection.query<RowDataPacket[]>(
      `SELECT id
       FROM production_orders
       WHERE id = ?
       LIMIT 1
       FOR UPDATE`,
      [id],
    );

    if (lockedRows.length === 0) {
      return null;
    }

    return this.findById(id, connection);
  },

  async findItemsByOrderId(
    orderId: number,
    connection?: PoolConnection,
  ): Promise<ProductionOrderItem[]> {
    const executor = getExecutor(connection);
    const [rows] = await executor.query<ProductionOrderItemRow[]>(
      `SELECT id, order_id, color, size, quantity
       FROM production_order_items
       WHERE order_id = ?
       ORDER BY id ASC`,
      [orderId],
    );

    return rows.map(mapRowToProductionOrderItem);
  },

  async findStageHistoryByOrderId(
    orderId: number,
    connection?: PoolConnection,
  ): Promise<StageHistoryEntry[]> {
    const executor = getExecutor(connection);
    const [rows] = await executor.query<StageHistoryRow[]>(
      `SELECT
         h.id,
         h.order_id,
         h.from_status,
         h.to_status,
         h.is_rework,
         h.reason,
         h.changed_by,
         u.name AS changed_by_name,
         h.created_at
       FROM production_order_stage_history h
       INNER JOIN users u ON u.id = h.changed_by
       WHERE h.order_id = ?
       ORDER BY h.created_at ASC, h.id ASC`,
      [orderId],
    );

    return rows.map(mapRowToStageHistoryEntry);
  },

  async findNotesByOrderId(
    orderId: number,
    connection?: PoolConnection,
  ): Promise<OrderNote[]> {
    const executor = getExecutor(connection);
    const [rows] = await executor.query<OrderNoteRow[]>(
      `SELECT
         n.id,
         n.order_id,
         n.stage_at_time,
         n.content,
         n.created_by,
         u.name AS created_by_name,
         n.created_at
       FROM production_order_notes n
       INNER JOIN users u ON u.id = n.created_by
       WHERE n.order_id = ?
       ORDER BY n.created_at ASC, n.id ASC`,
      [orderId],
    );

    return rows.map(mapRowToOrderNote);
  },

  async findNoteById(
    noteId: number,
    connection?: PoolConnection,
  ): Promise<OrderNote | null> {
    const executor = getExecutor(connection);
    const [rows] = await executor.query<OrderNoteRow[]>(
      `SELECT
         n.id,
         n.order_id,
         n.stage_at_time,
         n.content,
         n.created_by,
         u.name AS created_by_name,
         n.created_at
       FROM production_order_notes n
       INNER JOIN users u ON u.id = n.created_by
       WHERE n.id = ?
       LIMIT 1`,
      [noteId],
    );

    const row = rows[0];
    return row ? mapRowToOrderNote(row) : null;
  },

  async createOrderNote(
    data: {
      orderId: number;
      stageAtTime: OrderStatus;
      content: string;
      createdBy: number;
    },
    connection: PoolConnection,
  ): Promise<number> {
    const [result] = await connection.query<ResultSetHeader>(
      `INSERT INTO production_order_notes (
        order_id,
        stage_at_time,
        content,
        created_by
      ) VALUES (?, ?, ?, ?)`,
      [data.orderId, data.stageAtTime, data.content, data.createdBy],
    );

    return result.insertId;
  },

  async getNextOrderSequenceForYear(
    year: number,
    connection: PoolConnection,
  ): Promise<number> {
    const [rows] = await connection.query<MaxSequenceRow[]>(
      `SELECT MAX(CAST(SUBSTRING_INDEX(order_code, '-', -1) AS UNSIGNED)) AS max_seq
       FROM production_orders
       WHERE order_code LIKE ?
       FOR UPDATE`,
      [`OP-${year}-%`],
    );

    const rawMax = rows[0]?.max_seq;
    const maxSeq = rawMax !== null && rawMax !== undefined ? Number(rawMax) : 0;
    return Number.isFinite(maxSeq) ? maxSeq + 1 : 1;
  },

  async createOrder(
    data: CreateProductionOrderRecord,
    connection: PoolConnection,
  ): Promise<number> {
    const [result] = await connection.query<ResultSetHeader>(
      `INSERT INTO production_orders (
        order_code,
        reference_id,
        status,
        due_date,
        planned_total,
        unit_cost,
        unit_sale_price,
        notes,
        created_by
      ) VALUES (?, ?, 'PLANEJADA', ?, ?, ?, ?, ?, ?)`,
      [
        data.orderCode,
        data.referenceId,
        data.dueDate,
        data.plannedTotal,
        data.unitCost.toFixed(2),
        data.unitSalePrice.toFixed(2),
        data.notes,
        data.createdBy,
      ],
    );

    return result.insertId;
  },

  async createOrderItems(
    orderId: number,
    items: readonly CreateOrderItemRecord[],
    connection: PoolConnection,
  ): Promise<void> {
    if (items.length === 0) {
      return;
    }

    const placeholders = items.map(() => '(?, ?, ?, ?)').join(', ');
    const params: Array<number | string> = [];

    for (const item of items) {
      params.push(orderId, item.color, item.size, item.quantity);
    }

    await connection.query<ResultSetHeader>(
      `INSERT INTO production_order_items (
        order_id,
        color,
        size,
        quantity
      ) VALUES ${placeholders}`,
      params,
    );
  },

  async createStageHistoryEntry(
    data: CreateStageHistoryRecord,
    connection: PoolConnection,
  ): Promise<void> {
    await connection.query<ResultSetHeader>(
      `INSERT INTO production_order_stage_history (
        order_id,
        from_status,
        to_status,
        is_rework,
        reason,
        changed_by
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      [
        data.orderId,
        data.fromStatus,
        data.toStatus,
        data.isRework,
        data.reason,
        data.changedBy,
      ],
    );
  },

  async createInitialStageHistory(
    data: { orderId: number; changedBy: number },
    connection: PoolConnection,
  ): Promise<void> {
    await this.createStageHistoryEntry(
      {
        orderId: data.orderId,
        fromStatus: null,
        toStatus: 'PLANEJADA',
        isRework: false,
        reason: null,
        changedBy: data.changedBy,
      },
      connection,
    );
  },

  async updateStage(
    data: UpdateOrderStageRecord,
    connection: PoolConnection,
  ): Promise<void> {
    if (data.qualityClosure) {
      await connection.query<ResultSetHeader>(
        `UPDATE production_orders
         SET
           status = ?,
           approved_qty = ?,
           second_quality_qty = ?,
           loss_qty = ?,
           completed_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          data.status,
          data.qualityClosure.approvedQty,
          data.qualityClosure.secondQualityQty,
          data.qualityClosure.lossQty,
          data.orderId,
        ],
      );
      return;
    }

    await connection.query<ResultSetHeader>(
      `UPDATE production_orders
       SET status = ?
       WHERE id = ?`,
      [data.status, data.orderId],
    );
  },

  async cancelOrder(
    data: { orderId: number; reason: string },
    connection: PoolConnection,
  ): Promise<void> {
    await connection.query<ResultSetHeader>(
      `UPDATE production_orders
       SET
         status = 'CANCELADA',
         cancel_reason = ?
       WHERE id = ?`,
      [data.reason, data.orderId],
    );
  },

  async deleteById(
    orderId: number,
    connection: PoolConnection,
  ): Promise<boolean> {
    const [result] = await connection.query<ResultSetHeader>(
      `DELETE FROM production_orders
       WHERE id = ?`,
      [orderId],
    );

    return result.affectedRows > 0;
  },
};
