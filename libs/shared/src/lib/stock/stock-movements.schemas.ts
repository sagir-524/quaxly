import * as z from 'zod/mini';
import {
  isoDateTimeSchema,
  listQueryShape,
  named,
  namedRefSchema,
  paginatedSchema,
} from '../common/common.schemas';
import {
  signedQuantitySchema,
  stockItemSchema,
  stockNoteSchema,
} from './stock-quantity.schemas';

// The stock ledger: every change to a stock level is one append-only movement.

// Stock only enters or leaves the business through adjustments for now; supplier
// receipts arrive with purchase orders.
export const STOCK_MOVEMENT_TYPES = [
  'adjustment',
  'transfer_out',
  'transfer_in',
] as const;
export const stockMovementTypeSchema = z.enum(STOCK_MOVEMENT_TYPES);
export type StockMovementType = z.infer<typeof stockMovementTypeSchema>;

export const STOCK_ADJUSTMENT_REASONS = [
  'count',
  'damaged',
  'lost',
  'found',
  'other',
] as const;
export const stockAdjustmentReasonSchema = z.enum(STOCK_ADJUSTMENT_REASONS, {
  error: 'Pick a reason.',
});
export type StockAdjustmentReason = z.infer<typeof stockAdjustmentReasonSchema>;

export const stockMovementSchema = named(
  z.object({
    id: z.uuid(),
    type: stockMovementTypeSchema,
    /** Set on adjustments. */
    reason: z.nullable(stockAdjustmentReasonSchema),
    /** Signed change: positive in, negative out. */
    quantity: z.string(),
    /** On hand in this warehouse right after the movement. */
    balanceAfter: z.string(),
    warehouse: namedRefSchema,
    productBrand: stockItemSchema,
    /** For transfer legs: the transfer request they belong to. */
    transfer: z.nullable(z.object({ id: z.uuid(), number: z.number() })),
    /** For transfer legs: the warehouse on the other side. */
    counterpartWarehouse: z.nullable(namedRefSchema),
    note: z.nullable(z.string()),
    createdBy: namedRefSchema,
    createdAt: isoDateTimeSchema,
  }),
  'StockMovement',
);
export type StockMovement = z.infer<typeof stockMovementSchema>;

export const STOCK_MOVEMENT_SORT_COLUMNS = ['createdAt', 'quantity'] as const;
export type StockMovementSortColumn = (typeof STOCK_MOVEMENT_SORT_COLUMNS)[number];

/** GET /api/stock-movements (newest first by default). */
export const listStockMovementsQuerySchema = named(
  z.object({
    ...listQueryShape(STOCK_MOVEMENT_SORT_COLUMNS, 'createdAt', 'desc'),
    warehouseId: z.optional(z.uuid()),
    productId: z.optional(z.uuid()),
    productBrandId: z.optional(z.uuid()),
    transferId: z.optional(z.uuid()),
    type: z.optional(stockMovementTypeSchema),
    /** Movements at or after this instant. */
    from: z.optional(isoDateTimeSchema),
    /** Movements before this instant. */
    to: z.optional(isoDateTimeSchema),
  }),
  'ListStockMovementsQuery',
);
export type ListStockMovementsQuery = z.input<typeof listStockMovementsQuerySchema>;

export const stockMovementListSchema = paginatedSchema(
  stockMovementSchema,
  'StockMovementList',
);
export type StockMovementList = z.infer<typeof stockMovementListSchema>;

/** POST /api/stock-movements/adjustments */
export const adjustStockRequestSchema = named(
  z.object({
    warehouseId: z.uuid('Pick a warehouse.'),
    productBrandId: z.uuid('Pick a product item.'),
    quantity: signedQuantitySchema,
    reason: stockAdjustmentReasonSchema,
    note: stockNoteSchema,
  }),
  'AdjustStockRequest',
);
export type AdjustStockRequest = z.input<typeof adjustStockRequestSchema>;
export type AdjustStock = z.output<typeof adjustStockRequestSchema>;
