import type {
  StockAdjustmentReason,
  StockAvailability,
  StockMovementType,
} from '@quaxly/shared';

export const MOVEMENT_TYPE_LABELS: Record<StockMovementType, string> = {
  adjustment: 'Adjustment',
  transfer_out: 'Transfer out',
  transfer_in: 'Transfer in',
};

export const ADJUSTMENT_REASON_LABELS: Record<StockAdjustmentReason, string> = {
  count: 'Stock count',
  damaged: 'Damaged',
  lost: 'Lost or stolen',
  found: 'Found',
  other: 'Other',
};

export const AVAILABILITY_LABELS: Record<StockAvailability, string> = {
  in: 'In stock',
  low: 'Low',
  out: 'Out of stock',
};
