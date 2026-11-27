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
  createSupplierPriceRequestSchema,
  type ProductBrand,
  type SupplierPrice,
} from '@quaxly/shared';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { firstValueFrom } from 'rxjs';
import { apiErrorMessage } from '../../../../../core/utils/http-error';
import { SchemaErrorPipe } from '../../../../../shared/forms/schema-error.pipe';
import { SuppliersApiService } from '../../../../inventory/suppliers/suppliers-api.service';
import { SupplierPricesApiService } from '../../supplier-prices-api.service';

export interface SupplierPriceFormDialogContext {
  /** The brand item the price is for. */
  readonly item: ProductBrand;
  /** Edit this price; omit to add one. */
  readonly price?: SupplierPrice;
  /** Suppliers that already have a price for the item (not offered when adding). */
  readonly usedSupplierIds: readonly string[];
}

interface SupplierPriceFormModel {
  supplierId: string;
  costPrice: string;
  supplierSku: string;
  notes: string;
}

const schema = createSupplierPriceRequestSchema.shape;

/** Add or edit what a supplier charges us for a brand item. Closes with the saved price. */
@Component({
  selector: 'app-supplier-price-form-dialog',
  imports: [
    FormRoot,
    FormField,
    NgIcon,
    SchemaErrorPipe,
    HlmAlertImports,
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmInputImports,
    HlmNativeSelectImports,
    HlmSkeletonImports,
    HlmSpinnerImports,
    HlmTextareaImports,
  ],
  providers: [provideIcons({ lucideCircleAlert })],
  templateUrl: './supplier-price-form-dialog.html',
  styleUrl: './supplier-price-form-dialog.css',
})
export class SupplierPriceFormDialog {
  private readonly api = inject(SupplierPricesApiService);
  private readonly dialogRef = inject<BrnDialogRef<SupplierPrice>>(BrnDialogRef);
  protected readonly ctx = injectBrnDialogContext<SupplierPriceFormDialogContext>();

  protected readonly editing = this.ctx.price;
  protected readonly itemLabel = `${this.ctx.item.brand.name} ${this.ctx.item.product.name}`;
  protected readonly error = signal<string | null>(null);

  /** Only needed when adding (the supplier is fixed afterwards). */
  protected readonly suppliers = inject(SuppliersApiService).all(
    () => !this.editing,
  );
  protected readonly supplierOptions = computed(() =>
    (this.suppliers.value()?.items ?? []).filter(
      (s) => s.status === 'active' && !this.ctx.usedSupplierIds.includes(s.id),
    ),
  );

  private readonly model = signal<SupplierPriceFormModel>({
    supplierId: '',
    costPrice: this.editing?.costPrice ?? '',
    supplierSku: this.editing?.supplierSku ?? '',
    notes: this.editing?.notes ?? '',
  });

  protected readonly priceForm = form(
    this.model,
    (path) => {
      if (!this.editing) {
        required(path.supplierId, { message: 'Pick a supplier.' });
      }
      required(path.costPrice);
      validateStandardSchema(path.costPrice, schema.costPrice);
      validateStandardSchema(path.supplierSku, schema.supplierSku);
      validateStandardSchema(path.notes, schema.notes);
    },
    { submission: { action: () => this.save() } },
  );

  private async save(): Promise<undefined> {
    this.error.set(null);
    const { supplierId, ...rest } = this.model();
    try {
      const price = await firstValueFrom(
        this.editing
          ? this.api.update(this.editing.id, rest)
          : this.api.create({
              productBrandId: this.ctx.item.id,
              supplierId,
              ...rest,
            }),
      );
      this.dialogRef.close(price);
    } catch (err) {
      this.error.set(
        apiErrorMessage(err) ?? 'Something went wrong. Please try again.',
      );
    }
    return undefined;
  }
}
