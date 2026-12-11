import { OrderStatus } from './order';
import { Sector } from './user';

export interface DashboardStageDistributionItem {
  status: OrderStatus;
  orderCount: number;
  piecesCount: number;
  overdueCount: number;
}

export interface DashboardQualityMetrics {
  closedOrdersCount: number;
  closedPlannedPieces: number;
  approvedQty: number;
  secondQualityQty: number;
  lossQty: number;
  firstQualityRatePct: number | null;
  secondQualityRatePct: number | null;
  lossRatePct: number | null;
}

export interface DashboardFinancialMetrics {
  closedOrdersCount: number;
  totalCost: number;
  estimatedRevenue: number;
  estimatedProfit: number;
  profitMarginPct: number | null;
  wasteCost: number;
  wastePct: number | null;
}

export interface DashboardGlobalOperationalMetrics {
  totalOrdersCount: number;
  activeOrdersCount: number;
  activePiecesCount: number;
  overdueOrdersCount: number;
  overduePiecesCount: number;
  completedOrdersCount: number;
  canceledOrdersCount: number;
  reworkCount: number;
  stageDistribution: DashboardStageDistributionItem[];
  qualityMetrics: DashboardQualityMetrics;
}

export interface DashboardSectorOperationalMetrics {
  sector: Sector;
  queueOrdersCount: number;
  piecesInProgressCount: number;
  overdueOrdersCount: number;
  overduePiecesCount: number;
  reworkCount: number;
  reworkFromSectorCount: number;
  reworkToSectorCount: number;
  qualityMetrics?: DashboardQualityMetrics;
}

export interface AdminDashboardMetricsResponse {
  scope: 'GLOBAL';
  operationalMetrics: DashboardGlobalOperationalMetrics;
  financialMetrics: DashboardFinancialMetrics;
}

export interface PcpDashboardMetricsResponse {
  scope: 'GLOBAL';
  operationalMetrics: DashboardGlobalOperationalMetrics;
}

export interface SupervisorDashboardMetricsResponse {
  scope: 'SECTOR';
  sector: Sector;
  sectorMetrics: DashboardSectorOperationalMetrics;
}

export type DashboardMetricsResponse =
  | AdminDashboardMetricsResponse
  | PcpDashboardMetricsResponse
  | SupervisorDashboardMetricsResponse;
