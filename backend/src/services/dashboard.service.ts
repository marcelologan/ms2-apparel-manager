import {
  dashboardRepository,
  GlobalFinancialTotalsRecord,
  GlobalQualityTotalsRecord,
  GlobalStageDistributionRecord,
} from '../repositories/dashboard.repository';
import { AppError } from '../types/AppError';
import {
  DashboardFinancialMetrics,
  DashboardGlobalOperationalMetrics,
  DashboardMetricsResponse,
  DashboardQualityMetrics,
  DashboardStageDistributionItem,
} from '../types/dashboard';
import {
  isTerminalOrderStatus,
  ORDER_STATUSES,
  OrderStatus,
} from '../types/order';
import { AuthenticatedUser } from '../types/user';

function roundPercentage(part: number, total: number): number | null {
  if (total <= 0) {
    return null;
  }

  return Number(((part / total) * 100).toFixed(2));
}

function buildQualityMetrics(
  totals: GlobalQualityTotalsRecord,
): DashboardQualityMetrics {
  return {
    closedOrdersCount: totals.closedOrdersCount,
    closedPlannedPieces: totals.closedPlannedPieces,
    approvedQty: totals.approvedQty,
    secondQualityQty: totals.secondQualityQty,
    lossQty: totals.lossQty,
    firstQualityRatePct: roundPercentage(
      totals.approvedQty,
      totals.closedPlannedPieces,
    ),
    secondQualityRatePct: roundPercentage(
      totals.secondQualityQty,
      totals.closedPlannedPieces,
    ),
    lossRatePct: roundPercentage(totals.lossQty, totals.closedPlannedPieces),
  };
}

function buildFinancialMetrics(
  totals: GlobalFinancialTotalsRecord,
): DashboardFinancialMetrics {
  const totalCost = totals.totalCostCents / 100;
  const estimatedRevenue = totals.estimatedRevenueCents / 100;
  const estimatedProfitCents =
    totals.estimatedRevenueCents - totals.totalCostCents;
  const estimatedProfit = estimatedProfitCents / 100;
  const wasteCost = totals.wasteCostCents / 100;

  return {
    closedOrdersCount: totals.closedOrdersCount,
    totalCost,
    estimatedRevenue,
    estimatedProfit,
    profitMarginPct: roundPercentage(
      estimatedProfitCents,
      totals.estimatedRevenueCents,
    ),
    wasteCost,
    wastePct: roundPercentage(totals.wasteCostCents, totals.totalCostCents),
  };
}

function buildGlobalOperationalMetrics(
  stageRows: GlobalStageDistributionRecord[],
  qualityTotals: GlobalQualityTotalsRecord,
  reworkCount: number,
): DashboardGlobalOperationalMetrics {
  const rowByStatus = new Map<OrderStatus, GlobalStageDistributionRecord>();
  for (const row of stageRows) {
    rowByStatus.set(row.status, row);
  }

  const stageDistribution: DashboardStageDistributionItem[] = [];
  let totalOrdersCount = 0;
  let activeOrdersCount = 0;
  let activePiecesCount = 0;
  let overdueOrdersCount = 0;
  let overduePiecesCount = 0;
  let completedOrdersCount = 0;
  let canceledOrdersCount = 0;

  for (const status of ORDER_STATUSES) {
    const row = rowByStatus.get(status);
    const orderCount = row?.orderCount ?? 0;
    const piecesCount = row?.piecesCount ?? 0;
    const overdueCount = row?.overdueCount ?? 0;
    const overduePieces = row?.overduePiecesCount ?? 0;

    stageDistribution.push({
      status,
      orderCount,
      piecesCount,
      overdueCount,
    });

    totalOrdersCount += orderCount;
    overdueOrdersCount += overdueCount;
    overduePiecesCount += overduePieces;

    if (status === 'EXPEDICAO') {
      completedOrdersCount = orderCount;
    } else if (status === 'CANCELADA') {
      canceledOrdersCount = orderCount;
    }

    if (!isTerminalOrderStatus(status)) {
      activeOrdersCount += orderCount;
      activePiecesCount += piecesCount;
    }
  }

  return {
    totalOrdersCount,
    activeOrdersCount,
    activePiecesCount,
    overdueOrdersCount,
    overduePiecesCount,
    completedOrdersCount,
    canceledOrdersCount,
    reworkCount,
    stageDistribution,
    qualityMetrics: buildQualityMetrics(qualityTotals),
  };
}

export interface RequestedDashboardScope {
  scope?: string;
  sector?: string;
}

export const dashboardService = {
  async getMetrics(
    actor: AuthenticatedUser,
    requestedScope?: RequestedDashboardScope,
  ): Promise<DashboardMetricsResponse> {
    if (actor.role === 'SUPERVISOR') {
      if (!actor.sector) {
        throw new AppError(
          'Supervisor sem setor vinculado não pode consultar métricas do Dashboard.',
          403,
          'FORBIDDEN',
        );
      }

      if (
        (requestedScope?.scope !== undefined &&
          requestedScope.scope.toUpperCase() !== 'SECTOR') ||
        (requestedScope?.sector !== undefined &&
          requestedScope.sector.toUpperCase() !== actor.sector)
      ) {
        throw new AppError(
          'Supervisor só pode acessar métricas do seu próprio setor.',
          403,
          'FORBIDDEN',
        );
      }

      const [orderSummary, reworkSummary, sectorQualityTotals] =
        await Promise.all([
          dashboardRepository.getSectorOrderSummary(actor.sector),
          dashboardRepository.getSectorReworkSummary(actor.sector),
          actor.sector === 'QUALIDADE'
            ? dashboardRepository.getSectorQualityTotals(actor.sector)
            : Promise.resolve(null),
        ]);

      return {
        scope: 'SECTOR',
        sector: actor.sector,
        sectorMetrics: {
          sector: actor.sector,
          queueOrdersCount: orderSummary.queueOrdersCount,
          piecesInProgressCount: orderSummary.piecesInProgressCount,
          overdueOrdersCount: orderSummary.overdueOrdersCount,
          overduePiecesCount: orderSummary.overduePiecesCount,
          reworkCount: reworkSummary.reworkCount,
          reworkFromSectorCount: reworkSummary.reworkFromSectorCount,
          reworkToSectorCount: reworkSummary.reworkToSectorCount,
          ...(sectorQualityTotals !== null
            ? { qualityMetrics: buildQualityMetrics(sectorQualityTotals) }
            : {}),
        },
      };
    }

    const [stageRows, qualityTotals, reworkCount] = await Promise.all([
      dashboardRepository.getGlobalStageDistribution(),
      dashboardRepository.getGlobalQualityTotals(),
      dashboardRepository.getGlobalReworkCount(),
    ]);

    const operationalMetrics = buildGlobalOperationalMetrics(
      stageRows,
      qualityTotals,
      reworkCount,
    );

    if (actor.role === 'ADMIN') {
      const financialTotals =
        await dashboardRepository.getGlobalFinancialTotals();

      return {
        scope: 'GLOBAL',
        operationalMetrics,
        financialMetrics: buildFinancialMetrics(financialTotals),
      };
    }

    return {
      scope: 'GLOBAL',
      operationalMetrics,
    };
  },
};
