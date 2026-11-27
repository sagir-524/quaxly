import type { StockTransferStatus } from '@quaxly/shared';

export const TRANSFER_STATUS_LABELS: Record<StockTransferStatus, string> = {
  pending: 'Pending approval',
  approved: 'Approved',
  picked_up: 'Picked up',
  delivered: 'Delivered',
  received: 'Received',
  cancelled: 'Cancelled',
};

/** What the history shows for a change into each status ("Approved by Ada"). */
export const TRANSFER_EVENT_LABELS: Record<StockTransferStatus, string> = {
  pending: 'Requested',
  approved: 'Approved',
  picked_up: 'Picked up',
  delivered: 'Delivered',
  received: 'Received',
  cancelled: 'Cancelled',
};

export type BadgeVariant = 'default' | 'secondary' | 'destructive' | 'outline';

export const TRANSFER_STATUS_BADGES: Record<StockTransferStatus, BadgeVariant> = {
  pending: 'secondary',
  approved: 'default',
  picked_up: 'default',
  delivered: 'default',
  received: 'outline',
  cancelled: 'destructive',
};
