import { Component, inject, signal } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  required,
  validateStandardSchema,
} from '@angular/forms/signals';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleAlert } from '@ng-icons/lucide';
import { type Product, saveProductRequestSchema } from '@quaxly/shared';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { firstValueFrom } from 'rxjs';
import { apiErrorMessage } from '../../../../../core/utils/http-error';
import { SchemaErrorPipe } from '../../../../../shared/forms/schema-error.pipe';
import { CategoryPicker } from '../../../components/category-picker/category-picker';
import { ProductsApiService } from '../../products-api.service';

export interface ProductFormDialogContext {
  /** Edit this product; omit to create one. */
  readonly product?: Product;
}

/** Form model: every field is a string; the API turns blanks into null. */
interface ProductFormModel {
  name: string;
  unit: string;
  description: string;
}

const schema = saveProductRequestSchema.shape;

/** Create or edit a product and its categories. Closes with the saved product. */
@Component({
  selector: 'app-product-form-dialog',
  imports: [
    FormRoot,
    FormField,
    NgIcon,
    SchemaErrorPipe,
    CategoryPicker,
    HlmAlertImports,
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmInputImports,
    HlmSpinnerImports,
    HlmTextareaImports,
  ],
  providers: [provideIcons({ lucideCircleAlert })],
  templateUrl: './product-form-dialog.html',
  styleUrl: './product-form-dialog.css',
})
export class ProductFormDialog {
  private readonly api = inject(ProductsApiService);
  private readonly dialogRef = inject<BrnDialogRef<Product>>(BrnDialogRef);
  private readonly ctx = injectBrnDialogContext<ProductFormDialogContext>();

  protected readonly editing = this.ctx.product;
  protected readonly error = signal<string | null>(null);
  protected readonly categoryIds = signal<string[]>(
    this.editing?.categories.map((c) => c.id) ?? [],
  );

  private readonly model = signal<ProductFormModel>({
    name: this.editing?.name ?? '',
    unit: this.editing?.unit ?? 'pcs',
    description: this.editing?.description ?? '',
  });

  protected readonly productForm = form(
    this.model,
    (path) => {
      required(path.name);
      required(path.unit);
      validateStandardSchema(path.name, schema.name);
      validateStandardSchema(path.unit, schema.unit);
      validateStandardSchema(path.description, schema.description);
    },
    { submission: { action: () => this.save() } },
  );

  private async save(): Promise<undefined> {
    this.error.set(null);
    const body = { ...this.model(), categoryIds: this.categoryIds() };
    try {
      const product = await firstValueFrom(
        this.editing
          ? this.api.update(this.editing.id, body)
          : this.api.create(body),
      );
      this.dialogRef.close(product);
    } catch (err) {
      this.error.set(
        apiErrorMessage(err) ?? 'Something went wrong. Please try again.',
      );
    }
    return undefined;
  }
}
