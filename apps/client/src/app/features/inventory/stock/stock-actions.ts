import { formatNumber } from '@angular/common';
import { inject, LOCALE_ID } from '@angular/core';
import type { StockLevel, StockMovement } from '@quaxly/shared';
import { toast } from '@spartan-ng/brain/sonner';
import { map, type Observable } from 'rxjs';
import { injectOpenDialog } from '../../../shared/components/open-dialog';
import { AdjustStockDialog } from './dialogs/adjust-stock-dialog/adjust-stock-dialog';
import {
  ReorderLevelDialog,
  type ReorderLevelDialogContext,
} from './dialogs/reorder-level-dialog/reorder-level-dialog';
import { itemName, type StockDialogContext } from './stock-pickers';

/**
 * Opens the stock dialogs and toasts the outcome. Each returns an Observable that
 * emits true once the change is saved (then reload what shows stock), false when
 * the dialog was dismissed. Call in an injection context.
 */
export function injectStockActions() {
  const openDialog = injectOpenDialog();
  const locale = inject(LOCALE_ID);
  const qty = (value: string, unit: string) =>
    `${formatNumber(Math.abs(Number(value)), locale, '1.0-3')} ${unit}`;
  const done = <T>(
    result: Observable<T | undefined>,
    message: (value: T) => string,
  ): Observable<boolean> =>
    result.pipe(
      map((value) => {
        if (!value) return false;
        toast.success(message(value));
        return true;
      }),
    );

  const movementMessage = (verb: string) => (m: StockMovement) =>
    `${verb} ${qty(m.quantity, m.productBrand.unit)} of ${itemName(m.productBrand)} in ${m.warehouse.name}.`;

  return {
    adjust: (ctx: StockDialogContext = {}) =>
      done(
        openDialog<StockMovement, StockDialogContext>(AdjustStockDialog, ctx, {
          contentClass: 'sm:max-w-xl',
        }),
        (m) =>
          movementMessage(Number(m.quantity) < 0 ? 'Removed' : 'Added')(m),
      ),
    reorderLevel: (level: StockLevel) =>
      done(
        openDialog<StockLevel, ReorderLevelDialogContext>(ReorderLevelDialog, { level }),
        (l) =>
          l.reorderLevel === null
            ? `Reorder level cleared for ${itemName(l.productBrand)} in ${l.warehouse.name}.`
            : `Reorder level set to ${qty(l.reorderLevel, l.productBrand.unit)} for ${itemName(l.productBrand)} in ${l.warehouse.name}.`,
      ),
  };
}
