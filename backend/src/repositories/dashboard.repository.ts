import { RowDataPacket } from 'mysql2/promise';
import { pool } from '../database/pool';
import { OrderStatus } from '../types/order';
import { Sector } from '../types/user';

interface GlobalStageDistributionRow extends RowDataPacket {
  status: OrderStatus;
  order_count: number | string;
  pieces_count: number | string;
  overdue_count: number | string;
  overdue_pieces_count: number | string;
}

interface GlobalQualityTotalsRow extends RowDataPacket {
  closed_orders_count: number | string;
  closed_planned_pieces: number | string;
  approved_qty: number | string;
  second_quality_qty: number | string;
  loss_qty: number | string;
}

interface GlobalReworkCountRow extends RowDataPacket {
  rework_count: number | string;
}

interface GlobalFinancialTotalsRow extends RowDataPacket {
  closed_orders_count: number | string;
  total_cost: string | number;
  estimated_revenue: string | number;
  waste_cost: string | number;
}

interface SectorOrderSummaryRow extends RowDataPacket {
  queue_orders_count: number | string;
  pieces_in_progress_count: number | string;
  overdue_orders_count: number | string;
  overdue_pieces_count: number | string;
}

interface SectorReworkSummaryRow extends RowDataPacket {
  rework_count: number | string;
  rework_from_sector_count: number | string;
  rework_to_sector_count: number | string;
}

export interface GlobalStageDistributionRecord {
  status: OrderStatus;
  orderCount: number;
  piecesCount: number;
  overdueCount: number;
  overduePiecesCount: number;
}

export interface GlobalQualityTotalsRecord {
  closedOrdersCount: number;
  closedPlannedPieces: number;
  approvedQty: number;
  secondQualityQty: number;
  lossQty: number;
}

export interface GlobalFinancialTotalsRecord {
  closedOrdersCount: number;
  totalCostCents: number;
  estimatedRevenueCents: number;
  wasteCostCents: number;
}

export interface SectorOrderSummaryRecord {
  queueOrdersCount: number;
  piecesInProgressCount: number;
  overdueOrdersCount: number;
  overduePiecesCount: number;
}

export interface SectorReworkSummaryRecord {
  reworkCount: number;
  reworkFromSectorCount: number;
  reworkToSectorCount: number;
}

function toSafeInteger(value: number | string | null | undefined): number {
  if (value === null || value === undefined) {
    return 0;
  }

  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed)) {
    return 0;
  }

  return Math.trunc(parsed);
}

function parseDecimalToCents(value: string | number | null | undefined): number {
  if (value === null || value === undefined) {
    return 0;
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.round(value * 100) : 0;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return 0;
  }

  const match = /^([+-])?(\d+)(?:\.(\d+))?$/.exec(trimmed);
  if (!match) {
    const fallback = Number(trimmed);
    return Number.isFinite(fallback) ? Math.round(fallback * 100) : 0;
  }

  const sign = match[1] === '-' ? -1 : 1;
  const wholePart = Number.parseInt(match[2], 10);
  const rawFraction = match[3] ?? '';
  const paddedFraction = rawFraction.padEnd(3, '0');
  const twoDigits = Number.parseInt(paddedFraction.slice(0, 2), 10);
  const roundUpDigit = Number.parseInt(paddedFraction.slice(2, 3), 10);

  const cents = wholePart * 100 + twoDigits + (roundUpDigit >= 5 ? 1 : 0);
  return sign * cents;
}

export const dashboardRepository = {
  async getGlobalStageDistribution(): Promise<
    GlobalStageDistributionRecord[]
  > {
    const [rows] = await pool.query<GlobalStageDistributionRow[]>(
      `SELECT
         po.status,
         COUNT(*) AS order_count,
         COALESCE(SUM(po.planned_total), 0) AS pieces_count,
         COALESCE(
           SUM(
             CASE
               WHEN po.due_date < CURDATE()
                 AND po.status NOT IN ('EXPEDICAO', 'CANCELADA')
               THEN 1
               ELSE 0
             END
           ),
           0
         ) AS overdue_count,
         COALESCE(
           SUM(
             CASE
               WHEN po.due_date < CURDATE()
                 AND po.status NOT IN ('EXPEDICAO', 'CANCELADA')
               THEN po.planned_total
               ELSE 0
             END
           ),
           0
         ) AS overdue_pieces_count
       FROM production_orders po
       GROUP BY po.status`,
    );

    return rows.map((row) => ({
      status: row.status,
      orderCount: toSafeInteger(row.order_count),
      piecesCount: toSafeInteger(row.pieces_count),
      overdueCount: toSafeInteger(row.overdue_count),
      overduePiecesCount: toSafeInteger(row.overdue_pieces_count),
    }));
  },

  async getGlobalQualityTotals(): Promise<GlobalQualityTotalsRecord> {
    const [rows] = await pool.query<GlobalQualityTotalsRow[]>(
      `SELECT
         COUNT(*) AS closed_orders_count,
         COALESCE(SUM(po.planned_total), 0) AS closed_planned_pieces,
         COALESCE(SUM(po.approved_qty), 0) AS approved_qty,
         COALESCE(SUM(po.second_quality_qty), 0) AS second_quality_qty,
         COALESCE(SUM(po.loss_qty), 0) AS loss_qty
       FROM production_orders po
       WHERE po.status = 'EXPEDICAO'
         AND po.approved_qty IS NOT NULL
         AND po.second_quality_qty IS NOT NULL
         AND po.loss_qty IS NOT NULL`,
    );

    const row = rows[0];
    if (!row) {
      return {
        closedOrdersCount: 0,
        closedPlannedPieces: 0,
        approvedQty: 0,
        secondQualityQty: 0,
        lossQty: 0,
      };
    }

    return {
      closedOrdersCount: toSafeInteger(row.closed_orders_count),
      closedPlannedPieces: toSafeInteger(row.closed_planned_pieces),
      approvedQty: toSafeInteger(row.approved_qty),
      secondQualityQty: toSafeInteger(row.second_quality_qty),
      lossQty: toSafeInteger(row.loss_qty),
    };
  },

  async getGlobalReworkCount(): Promise<number> {
    const [rows] = await pool.query<GlobalReworkCountRow[]>(
      `SELECT COUNT(*) AS rework_count
       FROM production_order_stage_history
       WHERE is_rework = TRUE`,
    );

    return toSafeInteger(rows[0]?.rework_count);
  },

  async getGlobalFinancialTotals(): Promise<GlobalFinancialTotalsRecord> {
    const [rows] = await pool.query<GlobalFinancialTotalsRow[]>(
      `SELECT
         COUNT(*) AS closed_orders_count,
         COALESCE(SUM(po.planned_total * po.unit_cost), 0) AS total_cost,
         COALESCE(SUM(po.approved_qty * po.unit_sale_price), 0) AS estimated_revenue,
         COALESCE(SUM(po.loss_qty * po.unit_cost), 0) AS waste_cost
       FROM production_orders po
       WHERE po.status = 'EXPEDICAO'
         AND po.approved_qty IS NOT NULL
         AND po.second_quality_qty IS NOT NULL
         AND po.loss_qty IS NOT NULL`,
    );

    const row = rows[0];
    if (!row) {
      return {
        closedOrdersCount: 0,
        totalCostCents: 0,
        estimatedRevenueCents: 0,
        wasteCostCents: 0,
      };
    }

    return {
      closedOrdersCount: toSafeInteger(row.closed_orders_count),
      totalCostCents: parseDecimalToCents(row.total_cost),
      estimatedRevenueCents: parseDecimalToCents(row.estimated_revenue),
      wasteCostCents: parseDecimalToCents(row.waste_cost),
    };
  },

  async getSectorOrderSummary(
    sector: Sector,
  ): Promise<SectorOrderSummaryRecord> {
    const [rows] = await pool.query<SectorOrderSummaryRow[]>(
      `SELECT
         COUNT(*) AS queue_orders_count,
         COALESCE(SUM(po.planned_total), 0) AS pieces_in_progress_count,
         COALESCE(
           SUM(
             CASE
               WHEN po.due_date < CURDATE()
                 AND po.status NOT IN ('EXPEDICAO', 'CANCELADA')
               THEN 1
               ELSE 0
             END
           ),
           0
         ) AS overdue_orders_count,
         COALESCE(
           SUM(
             CASE
               WHEN po.due_date < CURDATE()
                 AND po.status NOT IN ('EXPEDICAO', 'CANCELADA')
               THEN po.planned_total
               ELSE 0
             END
           ),
           0
         ) AS overdue_pieces_count
       FROM production_orders po
       WHERE po.status = ?`,
      [sector],
    );

    const row = rows[0];
    if (!row) {
      return {
        queueOrdersCount: 0,
        piecesInProgressCount: 0,
        overdueOrdersCount: 0,
        overduePiecesCount: 0,
      };
    }

    return {
      queueOrdersCount: toSafeInteger(row.queue_orders_count),
      piecesInProgressCount: toSafeInteger(row.pieces_in_progress_count),
      overdueOrdersCount: toSafeInteger(row.overdue_orders_count),
      overduePiecesCount: toSafeInteger(row.overdue_pieces_count),
    };
  },

  async getSectorReworkSummary(
    sector: Sector,
  ): Promise<SectorReworkSummaryRecord> {
    const [rows] = await pool.query<SectorReworkSummaryRow[]>(
      `SELECT
         COUNT(*) AS rework_count,
         COALESCE(SUM(CASE WHEN from_status = ? THEN 1 ELSE 0 END), 0) AS rework_from_sector_count,
         COALESCE(SUM(CASE WHEN to_status = ? THEN 1 ELSE 0 END), 0) AS rework_to_sector_count
       FROM production_order_stage_history
       WHERE is_rework = TRUE
         AND (from_status = ? OR to_status = ?)`,
      [sector, sector, sector, sector],
    );

    const row = rows[0];
    if (!row) {
      return {
        reworkCount: 0,
        reworkFromSectorCount: 0,
        reworkToSectorCount: 0,
      };
    }

    return {
      reworkCount: toSafeInteger(row.rework_count),
      reworkFromSectorCount: toSafeInteger(row.rework_from_sector_count),
      reworkToSectorCount: toSafeInteger(row.rework_to_sector_count),
    };
  },

  async getSectorQualityTotals(
    sector: Sector,
  ): Promise<GlobalQualityTotalsRecord> {
    const [rows] = await pool.query<GlobalQualityTotalsRow[]>(
      `SELECT
         COUNT(*) AS closed_orders_count,
         COALESCE(SUM(po.planned_total), 0) AS closed_planned_pieces,
         COALESCE(SUM(po.approved_qty), 0) AS approved_qty,
         COALESCE(SUM(po.second_quality_qty), 0) AS second_quality_qty,
         COALESCE(SUM(po.loss_qty), 0) AS loss_qty
       FROM production_orders po
       WHERE po.status = 'EXPEDICAO'
         AND po.approved_qty IS NOT NULL
         AND po.second_quality_qty IS NOT NULL
         AND po.loss_qty IS NOT NULL
         AND EXISTS (
           SELECT 1
           FROM production_order_stage_history h
           WHERE h.order_id = po.id
             AND h.from_status = ?
             AND h.to_status = 'EXPEDICAO'
         )`,
      [sector],
    );

    const row = rows[0];
    if (!row) {
      return {
        closedOrdersCount: 0,
        closedPlannedPieces: 0,
        approvedQty: 0,
        secondQualityQty: 0,
        lossQty: 0,
      };
    }

    return {
      closedOrdersCount: toSafeInteger(row.closed_orders_count),
      closedPlannedPieces: toSafeInteger(row.closed_planned_pieces),
      approvedQty: toSafeInteger(row.approved_qty),
      secondQualityQty: toSafeInteger(row.second_quality_qty),
      lossQty: toSafeInteger(row.loss_qty),
    };
  },
};
