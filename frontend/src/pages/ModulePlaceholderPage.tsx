import { Badge } from '../components/ui';
import { useAuth } from '../contexts/auth-context';
import { ROLE_LABELS, SECTOR_LABELS } from '../types/user';

export interface ModulePlaceholderPageProps {
  title: string;
  description: string;
}

export function ModulePlaceholderPage({
  title,
  description,
}: ModulePlaceholderPageProps) {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-5xl">
      <div className="rounded-xl border border-subtle bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-ink-primary">
              {title}
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">{description}</p>
          </div>

          {user && (
            <Badge variant="primary" mono>
              {user.role === 'SUPERVISOR' && user.sector
                ? `${ROLE_LABELS[user.role]} — ${SECTOR_LABELS[user.sector].toUpperCase()}`
                : ROLE_LABELS[user.role]}
            </Badge>
          )}
        </div>

        <div className="mt-6 rounded-lg border border-subtle bg-elevated px-4 py-3 text-xs text-ink-secondary">
          Módulo protegido ativo na estrutura do <span className="font-mono text-ink-primary">AppShell</span>. A implementação detalhada deste domínio será entregue nas próximas etapas do roadmap.
        </div>
      </div>
    </div>
  );
}
