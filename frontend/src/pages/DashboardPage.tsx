import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  Kanban,
  Layers,
  Package,
  RefreshCcw,
  RotateCw,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { StageBadge } from '../components/domain';
import { Badge, Button } from '../components/ui';
import { useAuth } from '../contexts/auth-context';
import { useToast } from '../contexts/toast-context';
import { ApiError } from '../services/api';
import { dashboardService } from '../services/dashboard.service';
import {
  DashboardFinancialMetrics,
  DashboardGlobalOperationalMetrics,
  DashboardMetricsResponse,
  DashboardSectorOperationalMetrics,
} from '../types/dashboard';
import { OrderStatus } from '../types/order';
import { SECTOR_LABELS } from '../types/user';

const CURRENCY_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const STAGE_BAR_COLOR_CLASS: Record<OrderStatus, string> = {
  PLANEJADA: 'bg-ink-secondary',
  CORTE: 'bg-brand',
  COSTURA: 'bg-brand',
  ACABAMENTO: 'bg-brand',
  QUALIDADE: 'bg-status-warning',
  EXPEDICAO: 'bg-status-success',
  CANCELADA: 'bg-status-danger',
};

function formatCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }

  return CURRENCY_FORMATTER.format(value);
}

function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }

  return `${value.toFixed(2).replace('.', ',')}%`;
}

function formatInteger(value: number): string {
  return value.toLocaleString('pt-BR');
}

export function DashboardPage() {
  const { token, user: currentUser, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [metrics, setMetrics] = useState<DashboardMetricsResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleApiFailure = useCallback(
    (error: unknown, fallbackMessage: string): string => {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          showToast({
            type: 'error',
            title: 'Sessão expirada',
            message: 'Faça login novamente para continuar.',
          });
          logout();
        }
        return error.message;
      }

      return fallbackMessage;
    },
    [logout, showToast],
  );

  const loadMetrics = useCallback(
    async (options?: { signal?: AbortSignal; backgroundRefresh?: boolean }) => {
      if (!token) {
        return;
      }

      const isBackground = options?.backgroundRefresh === true;
      if (isBackground) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setErrorMessage(null);

      try {
        const data = await dashboardService.getMetrics(token, options?.signal);
        setMetrics(data);
      } catch (error: unknown) {
        if (options?.signal?.aborted) {
          return;
        }
        const message = handleApiFailure(
          error,
          'Não foi possível carregar os indicadores do Dashboard.',
        );
        setErrorMessage(message);
      } finally {
        if (!options?.signal?.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [token, handleApiFailure],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadMetrics({ signal: controller.signal });

    return () => {
      controller.abort();
    };
  }, [loadMetrics]);

  const isAdmin = currentUser?.role === 'ADMIN';
  const isSupervisor = currentUser?.role === 'SUPERVISOR';

  const headerTitle = isSupervisor
    ? 'Dashboard do Setor'
    : 'Dashboard de Produção';

  const headerDescription = isSupervisor
    ? 'Indicadores operacionais restritos à fila e retrabalhos do seu setor (RF11 / RN02).'
    : isAdmin
      ? 'Visão global operacional da fábrica e indicadores financeiros consolidados (RF11 / RN12).'
      : 'Visão global estritamente operacional do planejamento e chão de fábrica (RF11 / RN12).';

  const renderGlobalDashboard = (
    operational: DashboardGlobalOperationalMetrics,
    financial?: DashboardFinancialMetrics,
  ) => {
    if (operational.totalOrdersCount === 0) {
      return (
        <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-subtle bg-surface px-6 py-14 text-center">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-elevated text-ink-secondary">
            <Layers className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="max-w-md space-y-1">
            <p className="text-sm font-semibold text-ink-primary">
              Nenhuma Ordem de Produção cadastrada
            </p>
            <p className="text-xs text-ink-secondary">
              Emita a primeira Ordem de Produção para acompanhar a distribuição por etapa, qualidade e resultados no Dashboard.
            </p>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/orders')}
            leftIcon={<ClipboardList className="h-4 w-4" aria-hidden="true" />}
          >
            Ir para Ordens de Produção
          </Button>
        </div>
      );
    }

    const totalStageOrders = operational.totalOrdersCount;
    const { qualityMetrics } = operational;

    return (
      <div className="space-y-6">
        {/* KPIs Operacionais Globais */}
        <section
          aria-label="Indicadores operacionais globais"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <div className="rounded-xl border border-subtle bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink-secondary">
                OPs Ativas
              </span>
              <Activity className="h-4 w-4 text-brand" aria-hidden="true" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink-primary">
              {formatInteger(operational.activeOrdersCount)}
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums text-ink-secondary">
              {formatInteger(operational.activePiecesCount)} pçs em andamento
            </p>
          </div>

          <div
            className={`rounded-xl border p-4 ${
              operational.overdueOrdersCount > 0
                ? 'border-status-danger/40 bg-surface'
                : 'border-subtle bg-surface'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink-secondary">
                OPs Atrasadas
              </span>
              {operational.overdueOrdersCount > 0 ? (
                <Badge variant="danger">Atenção</Badge>
              ) : (
                <Badge variant="success">Em dia</Badge>
              )}
            </div>
            <p
              className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
                operational.overdueOrdersCount > 0
                  ? 'text-status-danger'
                  : 'text-ink-primary'
              }`}
            >
              {formatInteger(operational.overdueOrdersCount)}
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums text-ink-secondary">
              {formatInteger(operational.overduePiecesCount)} pçs com prazo vencido
            </p>
          </div>

          <div className="rounded-xl border border-subtle bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink-secondary">
                Retrabalhos Registrados
              </span>
              <RefreshCcw
                className="h-4 w-4 text-status-warning"
                aria-hidden="true"
              />
            </div>
            <p
              className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
                operational.reworkCount > 0
                  ? 'text-status-warning'
                  : 'text-ink-primary'
              }`}
            >
              {formatInteger(operational.reworkCount)}
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              Retrocessos de etapa registrados na auditoria
            </p>
          </div>

          <div className="rounded-xl border border-subtle bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink-secondary">
                OPs Concluídas (Expedição)
              </span>
              <CheckCircle2
                className="h-4 w-4 text-status-success"
                aria-hidden="true"
              />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-status-success">
              {formatInteger(operational.completedOrdersCount)}
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums text-ink-secondary">
              {formatInteger(operational.totalOrdersCount)} emitidas ·{' '}
              {formatInteger(operational.canceledOrdersCount)} canceladas
            </p>
          </div>
        </section>

        {/* Distribuição por Etapa e Qualidade no Fechamento */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <section
            aria-label="Distribuição de OPs por etapa"
            className="rounded-xl border border-subtle bg-surface p-5 lg:col-span-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-ink-primary">
                  Distribuição por Etapa
                </h2>
                <p className="text-xs text-ink-secondary">
                  Volume de Ordens de Produção e peças em cada etapa do fluxo fabril.
                </p>
              </div>
              <span className="font-mono text-xs tabular-nums text-ink-secondary">
                Total: {formatInteger(totalStageOrders)} OPs
              </span>
            </div>

            <div className="mt-5 space-y-3.5">
              {operational.stageDistribution.map((item) => {
                const widthPct =
                  totalStageOrders > 0
                    ? Math.round((item.orderCount / totalStageOrders) * 100)
                    : 0;

                return (
                  <div key={item.status} className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <StageBadge status={item.status} />
                        {item.overdueCount > 0 && (
                          <Badge variant="danger" mono>
                            {formatInteger(item.overdueCount)} atrasada(s)
                          </Badge>
                        )}
                      </div>

                      <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                        <span className="font-semibold text-ink-primary">
                          {formatInteger(item.orderCount)} OP(s)
                        </span>
                        <span className="text-ink-secondary">
                          {formatInteger(item.piecesCount)} pçs
                        </span>
                      </div>
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-elevated">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${STAGE_BAR_COLOR_CLASS[item.status]}`}
                        style={{
                          width: `${item.orderCount > 0 ? Math.max(widthPct, 4) : 0}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section
            aria-label="Taxas de qualidade no fechamento"
            className="flex flex-col justify-between rounded-xl border border-subtle bg-surface p-5"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-ink-primary">
                  Qualidade no Fechamento
                </h2>
                <Badge variant="neutral" mono>
                  {formatInteger(qualityMetrics.closedOrdersCount)} OP(s)
                </Badge>
              </div>
              <p className="mt-1 text-xs text-ink-secondary">
                Consolidado das OPs encerradas na etapa de Qualidade (RN07).
              </p>

              <div className="mt-4 space-y-3">
                <div className="rounded-lg border border-status-success/35 bg-status-success/10 p-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs text-ink-secondary">
                      1ª Qualidade (Aprovadas)
                    </span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-status-success">
                      {formatPercent(qualityMetrics.firstQualityRatePct)}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs tabular-nums text-ink-secondary">
                    {formatInteger(qualityMetrics.approvedQty)} pçs
                  </p>
                </div>

                <div className="rounded-lg border border-status-warning/35 bg-status-warning/10 p-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs text-ink-secondary">
                      2ª Qualidade
                    </span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-status-warning">
                      {formatPercent(qualityMetrics.secondQualityRatePct)}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs tabular-nums text-ink-secondary">
                    {formatInteger(qualityMetrics.secondQualityQty)} pçs
                  </p>
                </div>

                <div className="rounded-lg border border-status-danger/35 bg-status-danger/10 p-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs text-ink-secondary">
                      Perda Definitiva
                    </span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-status-danger">
                      {formatPercent(qualityMetrics.lossRatePct)}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs tabular-nums text-ink-secondary">
                    {formatInteger(qualityMetrics.lossQty)} pçs
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 border-t border-subtle pt-3 font-mono text-xs tabular-nums text-ink-secondary">
              {qualityMetrics.closedOrdersCount > 0 ? (
                <span>
                  Base encerrada:{' '}
                  <strong className="text-ink-primary">
                    {formatInteger(qualityMetrics.closedPlannedPieces)} pçs
                  </strong>
                </span>
              ) : (
                <span className="font-sans">
                  Nenhuma OP concluída em Expedição até o momento.
                </span>
              )}
            </div>
          </section>
        </div>

        {/* Indicadores Financeiros — Exclusivo ADMIN (RN12) */}
        {isAdmin && financial !== undefined && (
          <section
            aria-label="Indicadores financeiros consolidados"
            className="space-y-4 rounded-xl border border-brand/30 bg-surface p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand/15 text-brand">
                  <DollarSign className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-ink-primary">
                    Indicadores Financeiros
                  </h2>
                  <p className="text-xs text-ink-secondary">
                    Consolidado das OPs finalizadas em Expedição com snapshot de custo e venda (RN11 / RN12).
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Badge variant="neutral" mono>
                  {formatInteger(financial.closedOrdersCount)} OP(s) finalizada(s)
                </Badge>
                <Badge variant="primary">Restrito ADMIN</Badge>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-lg border border-subtle bg-elevated/60 p-4">
                <span className="block text-xs text-ink-secondary">
                  Custo Total de Produção
                </span>
                <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-ink-primary">
                  {formatCurrency(financial.totalCost)}
                </p>
                <span className="mt-1 block text-[11px] text-ink-secondary">
                  Σ (planejado × custo unitário)
                </span>
              </div>

              <div className="rounded-lg border border-subtle bg-elevated/60 p-4">
                <span className="block text-xs text-ink-secondary">
                  Receita Estimada (1ª Qual.)
                </span>
                <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-brand-accent">
                  {formatCurrency(financial.estimatedRevenue)}
                </p>
                <span className="mt-1 block text-[11px] text-ink-secondary">
                  Σ (1ª qualidade × preço de venda)
                </span>
              </div>

              <div className="rounded-lg border border-subtle bg-elevated/60 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-ink-secondary">
                    Lucro Estimado
                  </span>
                  <TrendingUp
                    className={`h-4 w-4 ${
                      financial.estimatedProfit >= 0
                        ? 'text-status-success'
                        : 'text-status-danger'
                    }`}
                    aria-hidden="true"
                  />
                </div>
                <p
                  className={`mt-2 font-mono text-xl font-semibold tabular-nums ${
                    financial.estimatedProfit >= 0
                      ? 'text-status-success'
                      : 'text-status-danger'
                  }`}
                >
                  {formatCurrency(financial.estimatedProfit)}
                </p>
                <span className="mt-1 block font-mono text-xs tabular-nums text-ink-secondary">
                  Margem: {formatPercent(financial.profitMarginPct)}
                </span>
              </div>

              <div className="rounded-lg border border-subtle bg-elevated/60 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-ink-secondary">
                    Desperdício (Perda)
                  </span>
                  <ShieldAlert
                    className="h-4 w-4 text-status-danger"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-status-danger">
                  {formatCurrency(financial.wasteCost)}
                </p>
                <span className="mt-1 block font-mono text-xs tabular-nums text-ink-secondary">
                  % sobre custo: {formatPercent(financial.wastePct)}
                </span>
              </div>
            </div>

            {financial.closedOrdersCount === 0 && (
              <p className="text-xs text-ink-secondary">
                Conclua ao menos uma OP na transição Qualidade → Expedição para consolidar receita, lucro e desperdício financeiro.
              </p>
            )}
          </section>
        )}
      </div>
    );
  };

  const renderSectorDashboard = (
    sectorMetrics: DashboardSectorOperationalMetrics,
  ) => {
    const sectorLabel = SECTOR_LABELS[sectorMetrics.sector];
    const qualityMetrics =
      sectorMetrics.sector === 'QUALIDADE'
        ? sectorMetrics.qualityMetrics
        : undefined;

    return (
      <div className="space-y-6">
        <section
          aria-label={`Indicadores do setor ${sectorLabel}`}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <div className="rounded-xl border border-subtle bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink-secondary">
                OPs na Fila do Setor
              </span>
              <ClipboardList
                className="h-4 w-4 text-brand"
                aria-hidden="true"
              />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink-primary">
              {formatInteger(sectorMetrics.queueOrdersCount)}
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              Ordens aguardando movimentação em {sectorLabel}
            </p>
          </div>

          <div className="rounded-xl border border-subtle bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink-secondary">
                Peças em Andamento
              </span>
              <Package className="h-4 w-4 text-brand-accent" aria-hidden="true" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink-primary">
              {formatInteger(sectorMetrics.piecesInProgressCount)}
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              Total planejado nas OPs do setor
            </p>
          </div>

          <div
            className={`rounded-xl border p-4 ${
              sectorMetrics.overdueOrdersCount > 0
                ? 'border-status-danger/40 bg-surface'
                : 'border-subtle bg-surface'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink-secondary">
                OPs Atrasadas no Setor
              </span>
              {sectorMetrics.overdueOrdersCount > 0 ? (
                <Badge variant="danger">Atenção</Badge>
              ) : (
                <Badge variant="success">Em dia</Badge>
              )}
            </div>
            <p
              className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
                sectorMetrics.overdueOrdersCount > 0
                  ? 'text-status-danger'
                  : 'text-ink-primary'
              }`}
            >
              {formatInteger(sectorMetrics.overdueOrdersCount)}
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums text-ink-secondary">
              {formatInteger(sectorMetrics.overduePiecesCount)} pçs com prazo vencido
            </p>
          </div>

          <div className="rounded-xl border border-subtle bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink-secondary">
                Retrabalhos no Setor
              </span>
              <RefreshCcw
                className="h-4 w-4 text-status-warning"
                aria-hidden="true"
              />
            </div>
            <p
              className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
                sectorMetrics.reworkCount > 0
                  ? 'text-status-warning'
                  : 'text-ink-primary'
              }`}
            >
              {formatInteger(sectorMetrics.reworkCount)}
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              Ocorrências envolvendo {sectorLabel}
            </p>
          </div>
        </section>

        {qualityMetrics !== undefined && (
          <section
            aria-label="Qualidade nos fechamentos do setor"
            className="space-y-4 rounded-xl border border-subtle bg-surface p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-ink-primary">
                  Qualidade nos Fechamentos
                </h2>
                <p className="text-xs text-ink-secondary">
                  Consolidado das inspeções concluídas na transição Qualidade → Expedição (RN07).
                </p>
              </div>

              <Badge variant="neutral" mono>
                {formatInteger(qualityMetrics.closedOrdersCount)} OP(s) ·{' '}
                {formatInteger(qualityMetrics.closedPlannedPieces)} pçs
              </Badge>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-status-success/35 bg-status-success/10 p-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs text-ink-secondary">
                    1ª Qualidade (Aprovadas)
                  </span>
                  <span className="font-mono text-sm font-semibold tabular-nums text-status-success">
                    {formatPercent(qualityMetrics.firstQualityRatePct)}
                  </span>
                </div>
                <p className="mt-1.5 font-mono text-xs tabular-nums text-ink-secondary">
                  {formatInteger(qualityMetrics.approvedQty)} pçs
                </p>
              </div>

              <div className="rounded-lg border border-status-warning/35 bg-status-warning/10 p-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs text-ink-secondary">
                    2ª Qualidade
                  </span>
                  <span className="font-mono text-sm font-semibold tabular-nums text-status-warning">
                    {formatPercent(qualityMetrics.secondQualityRatePct)}
                  </span>
                </div>
                <p className="mt-1.5 font-mono text-xs tabular-nums text-ink-secondary">
                  {formatInteger(qualityMetrics.secondQualityQty)} pçs
                </p>
              </div>

              <div className="rounded-lg border border-status-danger/35 bg-status-danger/10 p-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs text-ink-secondary">
                    Perda Definitiva
                  </span>
                  <span className="font-mono text-sm font-semibold tabular-nums text-status-danger">
                    {formatPercent(qualityMetrics.lossRatePct)}
                  </span>
                </div>
                <p className="mt-1.5 font-mono text-xs tabular-nums text-ink-secondary">
                  {formatInteger(qualityMetrics.lossQty)} pçs
                </p>
              </div>
            </div>

            {qualityMetrics.closedOrdersCount === 0 && (
              <p className="text-xs text-ink-secondary">
                Nenhuma OP concluída pela Qualidade até o momento.
              </p>
            )}
          </section>
        )}

        <section
          aria-label="Detalhamento de retrabalhos e atalhos do setor"
          className="grid grid-cols-1 gap-6 lg:grid-cols-3"
        >
          <div className="rounded-xl border border-subtle bg-surface p-5 lg:col-span-2">
            <h2 className="text-sm font-semibold text-ink-primary">
              Movimentações de Retrabalho — {sectorLabel}
            </h2>
            <p className="mt-1 text-xs text-ink-secondary">
              Histórico de retrocessos originados ou destinados ao seu setor.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-subtle bg-elevated/60 p-4">
                <span className="block text-xs text-ink-secondary">
                  Recebidos para retrabalho
                </span>
                <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-status-warning">
                  {formatInteger(sectorMetrics.reworkToSectorCount)}
                </p>
                <span className="mt-1 block text-[11px] text-ink-secondary">
                  OPs que retornaram para {sectorLabel}
                </span>
              </div>

              <div className="rounded-lg border border-subtle bg-elevated/60 p-4">
                <span className="block text-xs text-ink-secondary">
                  Enviados para retrabalho
                </span>
                <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-ink-primary">
                  {formatInteger(sectorMetrics.reworkFromSectorCount)}
                </p>
                <span className="mt-1 block text-[11px] text-ink-secondary">
                  OPs retrocedidas a partir de {sectorLabel}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-subtle bg-surface p-5">
            <div>
              <h2 className="text-sm font-semibold text-ink-primary">
                Operação do Setor
              </h2>
              <p className="mt-1 text-xs text-ink-secondary">
                Acesse diretamente a fila de OPs alocadas em {sectorLabel}.
              </p>

              {sectorMetrics.queueOrdersCount === 0 && (
                <div
                  role="status"
                  className="mt-4 flex items-start gap-2.5 rounded-lg border border-subtle bg-elevated/60 p-3"
                >
                  <div className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-surface text-ink-secondary">
                    <Package className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-ink-primary">
                      Fila do setor {sectorLabel} vazia
                    </p>
                    <p className="mt-0.5 text-[11px] text-ink-secondary">
                      Não há OPs aguardando movimentação neste setor no momento.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              <Button
                variant="primary"
                onClick={() => navigate('/kanban')}
                leftIcon={<Kanban className="h-4 w-4" aria-hidden="true" />}
              >
                Abrir Kanban do Setor
              </Button>
              <Button
                variant="secondary"
                onClick={() => navigate('/orders')}
                leftIcon={
                  <ClipboardList className="h-4 w-4" aria-hidden="true" />
                }
              >
                Ver Ordens do Setor
              </Button>
            </div>
          </div>
        </section>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-ink-primary">
              {headerTitle}
            </h1>
            {isSupervisor && currentUser?.sector ? (
              <StageBadge status={currentUser.sector} />
            ) : (
              <Badge variant={isAdmin ? 'primary' : 'accent'} mono>
                {isAdmin ? 'ESCOPO GLOBAL + FINANCEIRO' : 'ESCOPO GLOBAL'}
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-ink-secondary">
            {headerDescription}
          </p>
        </div>

        <Button
          variant="secondary"
          onClick={() => {
            void loadMetrics({ backgroundRefresh: true });
          }}
          isLoading={isRefreshing}
          disabled={isLoading}
          leftIcon={<RotateCw className="h-4 w-4" aria-hidden="true" />}
        >
          Atualizar
        </Button>
      </div>

      {isLoading ? (
        <div
          className="space-y-6"
          aria-busy="true"
          aria-label="Carregando indicadores do Dashboard"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="h-28 animate-pulse rounded-xl border border-subtle bg-surface" />
            <div className="h-28 animate-pulse rounded-xl border border-subtle bg-surface" />
            <div className="h-28 animate-pulse rounded-xl border border-subtle bg-surface" />
            <div className="h-28 animate-pulse rounded-xl border border-subtle bg-surface" />
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="h-80 animate-pulse rounded-xl border border-subtle bg-surface lg:col-span-2" />
            <div className="h-80 animate-pulse rounded-xl border border-subtle bg-surface" />
          </div>
        </div>
      ) : errorMessage ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-center gap-4 rounded-xl border border-status-danger/40 bg-surface px-6 py-12 text-center"
        >
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-status-danger/15 text-status-danger">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="max-w-md space-y-1">
            <p className="text-sm font-semibold text-ink-primary">
              Falha ao carregar o Dashboard
            </p>
            <p className="text-xs text-ink-secondary">{errorMessage}</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void loadMetrics();
            }}
            leftIcon={<RotateCw className="h-4 w-4" aria-hidden="true" />}
          >
            Tentar novamente
          </Button>
        </div>
      ) : metrics ? (
        metrics.scope === 'SECTOR' ? (
          renderSectorDashboard(metrics.sectorMetrics)
        ) : (
          renderGlobalDashboard(
            metrics.operationalMetrics,
            'financialMetrics' in metrics ? metrics.financialMetrics : undefined,
          )
        )
      ) : (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-subtle bg-surface px-6 py-12 text-center">
          <p className="text-sm font-semibold text-ink-primary">
            Nenhum indicador disponível
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void loadMetrics();
            }}
          >
            Recarregar
          </Button>
        </div>
      )}
    </div>
  );
}
