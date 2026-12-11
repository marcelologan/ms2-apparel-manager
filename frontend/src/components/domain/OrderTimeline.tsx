import {
  ArrowRight,
  Ban,
  CheckCircle2,
  ClipboardList,
  MessageSquareText,
  RotateCcw,
} from 'lucide-react';
import { OrderNote, StageHistoryEntry } from '../../types/order';
import { Badge } from '../ui';
import { StageBadge } from './StageBadge';

export interface OrderTimelineProps {
  stageHistory: readonly StageHistoryEntry[];
  notes: readonly OrderNote[];
}

type TimelineItem =
  | {
      kind: 'stage';
      timestampMs: number;
      entry: StageHistoryEntry;
    }
  | {
      kind: 'note';
      timestampMs: number;
      note: OrderNote;
    };

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
});

function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return DATE_TIME_FORMATTER.format(date);
}

function parseTimestampMs(isoString: string): number {
  const ms = Date.parse(isoString);
  return Number.isNaN(ms) ? 0 : ms;
}

export function OrderTimeline({ stageHistory, notes }: OrderTimelineProps) {
  const items: TimelineItem[] = [
    ...stageHistory.map((entry) => ({
      kind: 'stage' as const,
      timestampMs: parseTimestampMs(entry.createdAt),
      entry,
    })),
    ...notes.map((note) => ({
      kind: 'note' as const,
      timestampMs: parseTimestampMs(note.createdAt),
      note,
    })),
  ].sort((a, b) => {
    if (a.timestampMs !== b.timestampMs) {
      return a.timestampMs - b.timestampMs;
    }

    if (a.kind !== b.kind) {
      return a.kind === 'stage' ? -1 : 1;
    }

    const aId = a.kind === 'stage' ? a.entry.id : a.note.id;
    const bId = b.kind === 'stage' ? b.entry.id : b.note.id;
    return aId - bId;
  });

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-subtle bg-elevated/40 px-4 py-6 text-center text-xs text-ink-secondary">
        Nenhum evento registrado na timeline desta Ordem de Produção.
      </div>
    );
  }

  return (
    <ol className="relative space-y-3 border-l border-subtle pl-5">
      {items.map((item) => {
        if (item.kind === 'note') {
          const { note } = item;
          return (
            <li key={`note-${note.id}`} className="relative">
              <span
                aria-hidden="true"
                className="absolute -left-[27px] top-3 flex h-5 w-5 items-center justify-center rounded-full border border-brand-accent/40 bg-surface text-brand-accent"
              >
                <MessageSquareText className="h-3 w-3" />
              </span>

              <div className="rounded-lg border border-subtle bg-elevated/60 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="accent">Ocorrência</Badge>
                    <StageBadge status={note.stageAtTime} />
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-ink-secondary">
                    {formatDateTime(note.createdAt)}
                  </span>
                </div>

                <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-ink-primary">
                  {note.content}
                </p>

                <p className="mt-2 text-[11px] text-ink-secondary">
                  Registrado por{' '}
                  <span className="font-medium text-ink-primary">
                    {note.createdByName}
                  </span>
                </p>
              </div>
            </li>
          );
        }

        const { entry } = item;
        const isCreation = entry.fromStatus === null;
        const isCancellation = entry.toStatus === 'CANCELADA';
        const isCompletion = entry.toStatus === 'EXPEDICAO';
        const isRework = entry.isRework;

        let markerClass =
          'border-brand/40 bg-surface text-brand';
        let cardClass = 'border-subtle bg-elevated/50';
        let icon = <ArrowRight className="h-3 w-3" />;

        if (isCreation) {
          markerClass = 'border-subtle bg-surface text-ink-secondary';
          icon = <ClipboardList className="h-3 w-3" />;
        } else if (isRework) {
          markerClass =
            'border-status-warning/60 bg-status-warning/15 text-status-warning';
          cardClass = 'border-status-warning/45 bg-status-warning/10';
          icon = <RotateCcw className="h-3 w-3" />;
        } else if (isCancellation) {
          markerClass =
            'border-status-danger/60 bg-status-danger/15 text-status-danger';
          cardClass = 'border-status-danger/40 bg-status-danger/10';
          icon = <Ban className="h-3 w-3" />;
        } else if (isCompletion) {
          markerClass =
            'border-status-success/60 bg-status-success/15 text-status-success';
          cardClass = 'border-status-success/35 bg-status-success/5';
          icon = <CheckCircle2 className="h-3 w-3" />;
        }

        return (
          <li key={`stage-${entry.id}`} className="relative">
            <span
              aria-hidden="true"
              className={`absolute -left-[27px] top-3 flex h-5 w-5 items-center justify-center rounded-full border ${markerClass}`}
            >
              {icon}
            </span>

            <div className={`rounded-lg border p-3.5 ${cardClass}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {isCreation && (
                    <>
                      <Badge variant="neutral">Emissão da OP</Badge>
                      <StageBadge status={entry.toStatus} />
                    </>
                  )}

                  {!isCreation && entry.fromStatus && (
                    <>
                      {isRework && <Badge variant="warning">Retrabalho</Badge>}
                      {isCancellation && (
                        <Badge variant="danger">Cancelamento</Badge>
                      )}
                      {isCompletion && (
                        <Badge variant="success">Encerramento</Badge>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StageBadge status={entry.fromStatus} />
                        <ArrowRight
                          className={`h-3.5 w-3.5 ${
                            isRework
                              ? 'text-status-warning'
                              : isCancellation
                                ? 'text-status-danger'
                                : 'text-ink-secondary'
                          }`}
                          aria-hidden="true"
                        />
                        <StageBadge status={entry.toStatus} />
                      </div>
                    </>
                  )}
                </div>

                <span className="font-mono text-[11px] tabular-nums text-ink-secondary">
                  {formatDateTime(entry.createdAt)}
                </span>
              </div>

              {entry.reason && (
                <div
                  className={`mt-2.5 rounded-md border px-3 py-2 text-xs ${
                    isRework
                      ? 'border-status-warning/35 bg-surface/60 text-ink-primary'
                      : isCancellation
                        ? 'border-status-danger/35 bg-surface/60 text-ink-primary'
                        : 'border-subtle bg-surface/60 text-ink-primary'
                  }`}
                >
                  <span
                    className={`mr-1.5 font-semibold ${
                      isRework
                        ? 'text-status-warning'
                        : isCancellation
                          ? 'text-status-danger'
                          : 'text-ink-secondary'
                    }`}
                  >
                    {isRework
                      ? 'Justificativa:'
                      : isCancellation
                        ? 'Motivo:'
                        : 'Observação:'}
                  </span>
                  <span className="whitespace-pre-wrap">{entry.reason}</span>
                </div>
              )}

              <p className="mt-2 text-[11px] text-ink-secondary">
                Movimentado por{' '}
                <span className="font-medium text-ink-primary">
                  {entry.changedByName}
                </span>
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
