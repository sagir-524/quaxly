import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  required,
  validateStandardSchema,
} from '@angular/forms/signals';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleAlert } from '@ng-icons/lucide';
import {
  adjustStockRequestSchema,
  quantitySchema,
  STOCK_ADJUSTMENT_REASONS,
  type StockAdjustmentReason,
  type StockMovement,
} from '@quaxly/shared';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { firstValueFrom } from 'rxjs';
import { apiErrorMessage } from '../../../../../core/utils/http-error';
import { SchemaErrorPipe } from '../../../../../shared/forms/schema-error.pipe';
import { StockItemField } from '../../components/stock-item-field/stock-item-field';
import { WarehouseField } from '../../components/warehouse-field/warehouse-field';
import { StockApiService } from '../../stock-api.service';
import { ADJUSTMENT_REASON_LABELS } from '../../stock-labels';
import {
  injectStockPickers,
  quantityValue,
  roundQuantity,
  type StockDialogContext,
} from '../../stock-pickers';

interface AdjustStockFormModel {
  warehouseId: string;
  productBrandId: string;
  /** The form takes a direction and a positive amount; the API a signed quantity. */
  direction: 'remove' | 'add';
  quantity: string;
  reason: StockAdjustmentReason | '';
  note: string;
}

const schema = adjustStockRequestSchema.shape;

/** Correct the stock of an item in a warehouse, with a reason. Closes with the movement. */
@Component({
  selector: 'app-adjust-stock-dialog',
  imports: [
    DecimalPipe,
    FormRoot,
    FormField,
    NgIcon,
    SchemaErrorPipe,
    StockItemField,
    WarehouseField,
    HlmAlertImports,
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmInputImports,
    HlmNativeSelectImports,
    HlmSpinnerImports,
    HlmTextareaImports,
  ],
  providers: [provideIcons({ lucideCircleAlert })],
  templateUrl: './adjust-stock-dialog.html',
  styleUrl: './adjust-stock-dialog.css',
})
export class AdjustStockDialog {
  private readonly api = inject(StockApiService);
  private readonly dialogRef = inject<BrnDialogRef<StockMovement>>(BrnDialogRef);
  protected readonly ctx = injectBrnDialogContext<StockDialogContext>();
  protected readonly error = signal<string | null>(null);

  protected readonly reasons = STOCK_ADJUSTMENT_REASONS;
  protected readonly reasonLabels = ADJUSTMENT_REASON_LABELS;

  private readonly model = signal<AdjustStockFormModel>({
    warehouseId: this.ctx.warehouseId ?? '',
    productBrandId: this.ctx.item?.id ?? '',
    direction: 'remove',
    quantity: '',
    reason: '',
    note: '',
  });

  protected readonly pickers = injectStockPickers(
    this.ctx,
    computed(() => this.model().productBrandId),
  );
  protected readonly amounts = this.pickers.stockIn(
    computed(() => this.model().warehouseId),
  );
  /** On hand after the change, or null until the amount and the level are known. */
  protected readonly after = computed(() => {
    const amounts = this.amounts();
    const quantity = quantityValue(this.model().quantity);
    if (amounts === null || quantity === null) return null;
    return roundQuantity(
      this.model().direction === 'add'
        ? amounts.onHand + quantity
        : amounts.onHand - quantity,
    );
  });
  /** A removal that would dig into stock reserved for transfers. */
  protected readonly exceedsAvailable = computed(() => {
    const amounts = this.amounts();
    const quantity = quantityValue(this.model().quantity);
    return (
      this.model().direction === 'remove' &&
      amounts !== null &&
      quantity !== null &&
      quantity > amounts.available
    );
  });

  protected readonly adjustForm = form(
    this.model,
    (path) => {
      required(path.warehouseId);
      required(path.productBrandId);
      required(path.quantity);
      required(path.reason, { message: 'Pick a reason.' });
      validateStandardSchema(path.warehouseId, schema.warehouseId);
      validateStandardSchema(path.productBrandId, schema.productBrandId);
      validateStandardSchema(path.quantity, quantitySchema);
      validateStandardSchema(path.note, schema.note);
    },
    { submission: { action: () => this.save() } },
  );

  private async save(): Promise<undefined> {
    this.error.set(null);
    const { direction, quantity, reason, ...rest } = this.model();
    try {
      const movement = await firstValueFrom(
        this.api.adjust({
          ...rest,
          quantity: direction === 'remove' ? `-${quantity.trim()}` : quantity,
          reason: reason as StockAdjustmentReason,
        }),
      );
      this.dialogRef.close(movement);
    } catch (err) {
      this.error.set(
        apiErrorMessage(err) ?? 'Something went wrong. Please try again.',
      );
    }
    return undefined;
  }
}
