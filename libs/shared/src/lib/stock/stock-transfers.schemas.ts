import * as z from 'zod/mini';
import {
  isoDateTimeSchema,
  listQueryShape,
  named,
  namedRefSchema,
  paginatedSchema,
  requiredText,
} from '../common/common.schemas';
import {
  quantitySchema,
  STOCK_NOTE_MAX_LENGTH,
  stockItemSchema,
  stockNoteSchema,
} from './stock-quantity.schemas';

// Stock transfer requests: moving several brand items from one warehouse to another
// through an approval workflow.
//
//   pending ─approve─▶ approved ─pickup─▶ picked_up ─deliver─▶ delivered ─receive─▶ received
//      └──────cancel──────┴──▶ cancelled
//
// Approving reserves the stock at the source; receiving moves it to the destination;
// cancelling an approved transfer releases the reservation.

export const STOCK_TRANSFER_STATUSES = [
  'pending',
  'approved',
  'picked_up',
  'delivered',
  'received',
  'cancelled',
] as const;
export const stockTransferStatusSchema = z.enum(STOCK_TRANSFER_STATUSES);
export type StockTransferStatus = z.infer<typeof stockTransferStatusSchema>;

/** Statuses a transfer can still be cancelled from (before pickup). */
export const CANCELLABLE_TRANSFER_STATUSES = [
  'pending',
  'approved',
] as const satisfies readonly StockTransferStatus[];

/** Statuses in which the transfer's quantities are reserved at the source. */
export const RESERVING_TRANSFER_STATUSES = [
  'approved',
  'picked_up',
  'delivered',
] as const satisfies readonly StockTransferStatus[];

export const STOCK_TRANSFER_MAX_ITEMS = 100;

/** "TR-00042": how a transfer number is shown. */
export function formatTransferNumber(n: number): string {
  return `TR-${String(n).padStart(5, '0')}`;
}

export const stockTransferItemSchema = named(
  z.object({
    id: z.uuid(),
    productBrand: stockItemSchema,
    quantity: z.string(),
  }),
  'StockTransferItem',
);
export type StockTransferItem = z.infer<typeof stockTransferItemSchema>;

/** One status change in a transfer's history. */
export const stockTransferEventSchema = named(
  z.object({
    id: z.uuid(),
    /** Null for the row that created the transfer. */
    fromStatus: z.nullable(stockTransferStatusSchema),
    toStatus: stockTransferStatusSchema,
    actor: namedRefSchema,
    /** The cancel reason, or an optional comment on other steps. */
    note: z.nullable(z.string()),
    /** Set when the transfer was approved. */
    estimatedDeliveryAt: z.nullable(isoDateTimeSchema),
    createdAt: isoDateTimeSchema,
  }),
  'StockTransferEvent',
);
export type StockTransferEvent = z.infer<typeof stockTransferEventSchema>;

const transferBaseShape = {
  id: z.uuid(),
  number: z.number(),
  status: stockTransferStatusSchema,
  fromWarehouse: namedRefSchema,
  toWarehouse: namedRefSchema,
  note: z.nullable(z.string()),
  /** Set when approved. */
  estimatedDeliveryAt: z.nullable(isoDateTimeSchema),
  requestedBy: namedRefSchema,
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
};

export const stockTransferSchema = named(
  z.object({
    ...transferBaseShape,
    items: z.array(stockTransferItemSchema),
    /** Status history, oldest first. */
    events: z.array(stockTransferEventSchema),
  }),
  'StockTransfer',
);
export type StockTransfer = z.infer<typeof stockTransferSchema>;

/** A transfer in the list: no items or history, just how many items it has. */
export const stockTransferSummarySchema = named(
  z.object({ ...transferBaseShape, itemCount: z.number() }),
  'StockTransferSummary',
);
export type StockTransferSummary = z.infer<typeof stockTransferSummarySchema>;

export const STOCK_TRANSFER_SORT_COLUMNS = [
  'createdAt',
  'number',
  'estimatedDeliveryAt',
] as const;
export type StockTransferSortColumn = (typeof STOCK_TRANSFER_SORT_COLUMNS)[number];

/** GET /api/stock-transfers (newest first by default). `q` matches the number. */
export const listStockTransfersQuerySchema = named(
  z.object({
    ...listQueryShape(STOCK_TRANSFER_SORT_COLUMNS, 'createdAt', 'desc'),
    status: z.optional(stockTransferStatusSchema),
    fromWarehouseId: z.optional(z.uuid()),
    toWarehouseId: z.optional(z.uuid()),
    /** Either side of the transfer. */
    warehouseId: z.optional(z.uuid()),
    productBrandId: z.optional(z.uuid()),
  }),
  'ListStockTransfersQuery',
);
export type ListStockTransfersQuery = z.input<typeof listStockTransfersQuerySchema>;

export const stockTransferListSchema = paginatedSchema(
  stockTransferSummarySchema,
  'StockTransferList',
);
export type StockTransferList = z.infer<typeof stockTransferListSchema>;

export const createStockTransferItemSchema = z.object({
  productBrandId: z.uuid('Pick a product item.'),
  quantity: quantitySchema,
});

/** POST /api/stock-transfers */
export const createStockTransferRequestSchema = named(
  z
    .object({
      fromWarehouseId: z.uuid('Pick the warehouse to move from.'),
      toWarehouseId: z.uuid('Pick the warehouse to move to.'),
      items: z
        .array(createStockTransferItemSchema)
        .check(
          z.minLength(1, 'Add at least one item.'),
          z.maxLength(
            STOCK_TRANSFER_MAX_ITEMS,
            `Add at most ${STOCK_TRANSFER_MAX_ITEMS} items.`,
          ),
        ),
      note: stockNoteSchema,
    })
    .check(
      z.refine((t) => t.fromWarehouseId !== t.toWarehouseId, {
        error: 'Pick a different warehouse to move to.',
        path: ['toWarehouseId'],
      }),
      z.superRefine((t, ctx) => {
        const seen = new Set<string>();
        t.items.forEach((item, i) => {
          if (seen.has(item.productBrandId)) {
            ctx.addIssue({
              code: 'custom',
              message: 'This item is already in the transfer.',
              input: item.productBrandId,
              path: ['items', i, 'productBrandId'],
            });
          }
          seen.add(item.productBrandId);
        });
      }),
    ),
  'CreateStockTransferRequest',
);
export type CreateStockTransferRequest = z.input<
  typeof createStockTransferRequestSchema
>;
export type CreateStockTransfer = z.output<typeof createStockTransferRequestSchema>;

/** POST /api/stock-transfers/:id/approve (the time must be in the future). */
export const approveStockTransferRequestSchema = named(
  z.object({
    estimatedDeliveryAt: z.iso.datetime('Enter the estimated delivery date and time.'),
    note: stockNoteSchema,
  }),
  'ApproveStockTransferRequest',
);
export type ApproveStockTransferRequest = z.input<
  typeof approveStockTransferRequestSchema
>;
export type ApproveStockTransfer = z.output<typeof approveStockTransferRequestSchema>;

/** POST /api/stock-transfers/:id/cancel (also how an approver declines). */
export const cancelStockTransferRequestSchema = named(
  z.object({
    reason: requiredText('Enter a reason.', STOCK_NOTE_MAX_LENGTH),
  }),
  'CancelStockTransferRequest',
);
export type CancelStockTransferRequest = z.input<
  typeof cancelStockTransferRequestSchema
>;
export type CancelStockTransfer = z.output<typeof cancelStockTransferRequestSchema>;

/** POST /api/stock-transfers/:id/(pickup|deliver|receive): an optional comment. */
export const stockTransferStepRequestSchema = named(
  z.object({ note: stockNoteSchema }),
  'StockTransferStepRequest',
);
export type StockTransferStepRequest = z.input<typeof stockTransferStepRequestSchema>;
export type StockTransferStep = z.output<typeof stockTransferStepRequestSchema>;
