import { useEffect, useState } from 'react';
import { API_BASE_URL, ApiError, checkApiHealth } from './services/api';
import { HealthCheckResponse } from './types/api';

type HealthState =
  | { kind: 'loading' }
  | { kind: 'ready'; data: HealthCheckResponse }
  | { kind: 'error'; message: string };

interface StageTokenPreview {
  readonly stage: string;
  readonly colorVar: string;
  readonly tokenLabel: string;
}

const STAGE_TOKENS: readonly StageTokenPreview[] = [
  {
    stage: 'PLANEJADA',
    colorVar: 'var(--text-secondary)',
    tokenLabel: '--text-secondary',
  },
  {
    stage: 'CORTE',
    colorVar: 'var(--color-primary)',
    tokenLabel: '--color-primary',
  },
  {
    stage: 'COSTURA',
    colorVar: 'var(--color-primary)',
    tokenLabel: '--color-primary',
  },
  {
    stage: 'ACABAMENTO',
    colorVar: 'var(--color-primary)',
    tokenLabel: '--color-primary',
  },
  {
    stage: 'QUALIDADE',
    colorVar: 'var(--color-warning)',
    tokenLabel: '--color-warning',
  },
  {
    stage: 'EXPEDICAO',
    colorVar: 'var(--color-success)',
    tokenLabel: '--color-success',
  },
  {
    stage: 'CANCELADA',
    colorVar: 'var(--color-danger)',
    tokenLabel: '--color-danger',
  },
];

function formatHealthStatusLabel(state: HealthState): string {
  if (state.kind === 'loading') {
    return 'Verificando API...';
  }
  if (state.kind === 'error') {
    return 'Indisponível';
  }
  return state.data.database === 'connected'
    ? 'Conectado (200 OK)'
    : 'Banco indisponível';
}

export function App() {
  const [health, setHealth] = useState<HealthState>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();

    checkApiHealth(controller.signal)
      .then((data) => {
        setHealth({ kind: 'ready', data });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        const message =
          error instanceof ApiError
            ? error.message
            : 'API backend offline ou inacessível no momento.';
        setHealth({ kind: 'error', message });
      });

    return () => {
      controller.abort();
    };
  }, []);

  const healthColor =
    health.kind === 'loading'
      ? 'var(--color-accent)'
      : health.kind === 'ready' && health.data.status === 'ok'
        ? 'var(--color-success)'
        : 'var(--color-danger)';

  return (
    <div className="min-h-screen bg-app text-ink-primary font-sans">
      <header className="border-b border-subtle bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center rounded-md bg-brand px-2.5 py-1 text-xs font-bold tracking-wider text-on-brand">
              MS²
            </span>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-ink-primary">
                MS² Apparel Manager
              </h1>
              <p className="text-xs text-ink-secondary">
                Setup inicial do monorepo · Dark Mode &amp; Design System
              </p>
            </div>
          </div>

          <span className="rounded-md border border-subtle bg-elevated px-3 py-1 font-mono text-xs text-ink-secondary">
            {API_BASE_URL}
          </span>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-6 px-6 py-8 md:grid-cols-2">
        <section className="rounded-xl border border-subtle bg-surface p-6">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-ink-secondary">
            Status da API &amp; Banco MySQL
          </h2>

          <div className="mt-4 rounded-lg border border-subtle bg-elevated p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-ink-primary">
                GET /api/health
              </span>
              <span
                className="font-mono text-xs font-semibold"
                style={{ color: healthColor }}
              >
                {formatHealthStatusLabel(health)}
              </span>
            </div>

            {health.kind === 'ready' && (
              <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-subtle pt-3 text-xs">
                <div>
                  <dt className="text-ink-secondary">Database</dt>
                  <dd className="font-mono text-ink-primary">
                    {health.data.database}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-secondary">Timestamp</dt>
                  <dd className="font-mono text-ink-primary">
                    {health.data.timestamp}
                  </dd>
                </div>
              </dl>
            )}

            {health.kind === 'error' && (
              <p className="mt-3 border-t border-subtle pt-3 text-xs text-ink-secondary">
                {health.message}
              </p>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-subtle bg-surface p-6">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-ink-secondary">
            Validação Tipográfica (Inter + JetBrains Mono)
          </h2>

          <div className="mt-4 space-y-3 rounded-lg border border-subtle bg-elevated p-4">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-sm text-ink-secondary">
                Ordem de Produção
              </span>
              <span className="font-mono text-sm font-semibold text-brand">
                OP-2026-001
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-sm text-ink-secondary">Referência / SKU</span>
              <span className="font-mono text-sm text-ink-primary">
                REF-CAM-042
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-sm text-ink-secondary">Grade Planejada</span>
              <span className="font-mono text-sm text-ink-primary">
                120 un
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-sm text-ink-secondary">Valor Estimado</span>
              <span className="font-mono text-sm font-semibold text-status-success">
                R$ 12.450,00
              </span>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-subtle bg-surface p-6 md:col-span-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-ink-secondary">
            Tokens Semânticos das Etapas
          </h2>

          <div className="mt-4 flex flex-wrap gap-3">
            {STAGE_TOKENS.map((item) => (
              <div
                key={item.stage}
                className="flex items-center gap-2 rounded-lg border border-subtle bg-elevated px-3 py-2"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: item.colorVar }}
                />
                <span className="font-mono text-xs font-semibold text-ink-primary">
                  {item.stage}
                </span>
                <span className="font-mono text-xs text-ink-secondary">
                  {item.tokenLabel}
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
