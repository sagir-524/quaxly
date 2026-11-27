import { DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  validateStandardSchema,
} from '@angular/forms/signals';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleAlert } from '@ng-icons/lucide';
import {
  setReorderLevelRequestSchema,
  type StockLevel,
} from '@quaxly/shared';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { firstValueFrom } from 'rxjs';
import { apiErrorMessage } from '../../../../../core/utils/http-error';
import { SchemaErrorPipe } from '../../../../../shared/forms/schema-error.pipe';
import { StockApiService } from '../../stock-api.service';
import { itemName } from '../../stock-pickers';

export interface ReorderLevelDialogContext {
  readonly level: StockLevel;
}

/** Set or clear the low-stock threshold of an item in a warehouse. Closes with the level. */
@Component({
  selector: 'app-reorder-level-dialog',
  imports: [
    DecimalPipe,
    FormRoot,
    FormField,
    NgIcon,
    SchemaErrorPipe,
    HlmAlertImports,
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmInputImports,
    HlmSpinnerImports,
  ],
  providers: [provideIcons({ lucideCircleAlert })],
  templateUrl: './reorder-level-dialog.html',
  styleUrl: './reorder-level-dialog.css',
})
export class ReorderLevelDialog {
  private readonly api = inject(StockApiService);
  private readonly dialogRef = inject<BrnDialogRef<StockLevel>>(BrnDialogRef);
  protected readonly level = injectBrnDialogContext<ReorderLevelDialogContext>().level;
  protected readonly itemLabel = itemName(this.level.productBrand);
  protected readonly error = signal<string | null>(null);

  private readonly model = signal({
    reorderLevel: this.level.reorderLevel ? String(Number(this.level.reorderLevel)) : '',
  });

  protected readonly reorderForm = form(
    this.model,
    (path) => {
      validateStandardSchema(
        path.reorderLevel,
        setReorderLevelRequestSchema.shape.reorderLevel,
      );
    },
    { submission: { action: () => this.save() } },
  );

  private async save(): Promise<undefined> {
    this.error.set(null);
    try {
      const level = await firstValueFrom(
        this.api.setReorderLevel({
          warehouseId: this.level.warehouse.id,
          productBrandId: this.level.productBrand.id,
          reorderLevel: this.model().reorderLevel,
        }),
      );
      this.dialogRef.close(level);
    } catch (err) {
      this.error.set(
        apiErrorMessage(err) ?? 'Something went wrong. Please try again.',
      );
    }
    return undefined;
  }
}
