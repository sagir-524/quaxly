import * as z from 'zod/mini';
import { named, optionalText } from '../common/common.schemas';

// Building blocks shared by the stock schemas: quantities, the brand item a stock
// row is about, and notes.

export const STOCK_NOTE_MAX_LENGTH = 1000;

/** Up to 11 integer digits and 3 decimals (the columns are numeric(14, 3)). */
const QUANTITY_PATTERN = /^\d{1,11}(\.\d{1,3})?$/;
const SIGNED_QUANTITY_PATTERN = /^-?\d{1,11}(\.\d{1,3})?$/;
const isZero = (v: string) => Number(v) === 0;

const quantityText = (emptyMessage: string) =>
  z
    .string()
    .check(
      z.trim(),
      z.minLength(1, { error: emptyMessage, abort: true }),
    );

/**
 * A quantity of stock as a decimal string ("12" or "2.5"): strings keep amounts exact.
 * Must be more than zero. Responses always have 3 decimals.
 */
export const quantitySchema = quantityText('Enter a quantity.').check(
  z.regex(QUANTITY_PATTERN, {
    error: 'Enter a quantity like 12 or 2.5 (up to 3 decimals).',
    abort: true,
  }),
  z.refine((v) => !isZero(v), 'Enter a quantity more than zero.'),
);
export type Quantity = z.infer<typeof quantitySchema>;

/** A signed change of stock ("5" adds, "-2.5" removes); never zero. */
export const signedQuantitySchema = quantityText('Enter a quantity.').check(
  z.regex(SIGNED_QUANTITY_PATTERN, {
    error: 'Enter a quantity like 5 or -2.5 (up to 3 decimals).',
    abort: true,
  }),
  z.refine((v) => !isZero(v), 'The change can’t be zero.'),
);

/** A quantity that may be zero (e.g. a reorder level). */
export const nonNegativeQuantitySchema = z
  .string()
  .check(
    z.regex(QUANTITY_PATTERN, 'Enter a quantity like 10 or 2.5 (up to 3 decimals).'),
  );

/** The brand item a stock row is about. */
export const stockItemSchema = named(
  z.object({
    id: z.uuid(),
    productId: z.uuid(),
    productName: z.string(),
    brandId: z.uuid(),
    brandName: z.string(),
    sku: z.nullable(z.string()),
    /** The product's unit, e.g. "pcs" or "kg". */
    unit: z.string(),
  }),
  'StockItem',
);
export type StockItem = z.infer<typeof stockItemSchema>;

/** An optional note on a stock request: trimmed, blank becomes null. */
export const stockNoteSchema = z.optional(optionalText(STOCK_NOTE_MAX_LENGTH));
