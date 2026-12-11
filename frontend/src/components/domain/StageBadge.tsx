import { ORDER_STATUS_LABELS, OrderStatus } from '../../types/order';
import { Badge, BadgeVariant } from '../ui';

export interface StageBadgeProps {
  status: OrderStatus;
  className?: string;
}

const STAGE_BADGE_VARIANT: Record<OrderStatus, BadgeVariant> = {
  PLANEJADA: 'neutral',
  CORTE: 'primary',
  COSTURA: 'primary',
  ACABAMENTO: 'primary',
  QUALIDADE: 'warning',
  EXPEDICAO: 'success',
  CANCELADA: 'danger',
};

export function StageBadge({ status, className = '' }: StageBadgeProps) {
  return (
    <Badge
      variant={STAGE_BADGE_VARIANT[status]}
      mono
      className={className}
    >
      {ORDER_STATUS_LABELS[status]}
    </Badge>
  );
}
