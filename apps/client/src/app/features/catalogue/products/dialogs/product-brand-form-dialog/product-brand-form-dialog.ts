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
  createProductBrandRequestSchema,
  type Product,
  type ProductBrand,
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
import { firstValueFrom } from 'rxjs';
import { apiErrorMessage } from '../../../../../core/utils/http-error';
import { SchemaErrorPipe } from '../../../../../shared/forms/schema-error.pipe';
import { BrandsApiService } from '../../../../inventory/brands/brands-api.service';
import { ProductBrandsApiService } from '../../product-brands-api.service';

export interface ProductBrandFormDialogContext {
  readonly product: Pick<Product, 'id' | 'name' | 'unit'>;
  /** Edit this item; omit to add one. */
  readonly item?: ProductBrand;
  /** Brands the product already has an item for (not offered when adding). */
  readonly usedBrandIds: readonly string[];
}

interface ProductBrandFormModel {
  brandId: string;
  sku: string;
  sellPrice: string;
}

const schema = createProductBrandRequestSchema.shape;

/** Add a brand to a product with our sell price, or edit an item's SKU and price. */
@Component({
  selector: 'app-product-brand-form-dialog',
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
  ],
  providers: [provideIcons({ lucideCircleAlert })],
  templateUrl: './product-brand-form-dialog.html',
  styleUrl: './product-brand-form-dialog.css',
})
export class ProductBrandFormDialog {
  private readonly api = inject(ProductBrandsApiService);
  private readonly dialogRef = inject<BrnDialogRef<ProductBrand>>(BrnDialogRef);
  protected readonly ctx = injectBrnDialogContext<ProductBrandFormDialogContext>();

  protected readonly editing = this.ctx.item;
  protected readonly error = signal<string | null>(null);

  /** Only needed when adding (the brand is fixed afterwards). */
  protected readonly brands = inject(BrandsApiService).all(() => !this.editing);
  protected readonly brandOptions = computed(() =>
    (this.brands.value()?.items ?? []).filter(
      (b) => b.status === 'active' && !this.ctx.usedBrandIds.includes(b.id),
    ),
  );

  private readonly model = signal<ProductBrandFormModel>({
    brandId: '',
    sku: this.editing?.sku ?? '',
    sellPrice: this.editing?.sellPrice ?? '',
  });

  protected readonly itemForm = form(
    this.model,
    (path) => {
      if (!this.editing) {
        required(path.brandId, { message: 'Pick a brand.' });
      }
      required(path.sellPrice);
      validateStandardSchema(path.sku, schema.sku);
      validateStandardSchema(path.sellPrice, schema.sellPrice);
    },
    { submission: { action: () => this.save() } },
  );

  private async save(): Promise<undefined> {
    this.error.set(null);
    const { brandId, sku, sellPrice } = this.model();
    try {
      const item = await firstValueFrom(
        this.editing
          ? this.api.update(this.editing.id, { sku, sellPrice })
          : this.api.create({
              productId: this.ctx.product.id,
              brandId,
              sku,
              sellPrice,
            }),
      );
      this.dialogRef.close(item);
    } catch (err) {
      this.error.set(
        apiErrorMessage(err) ?? 'Something went wrong. Please try again.',
      );
    }
    return undefined;
  }
}
