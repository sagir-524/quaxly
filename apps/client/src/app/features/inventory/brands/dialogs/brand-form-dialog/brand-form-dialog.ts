import { Component, computed, inject, signal } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  required,
  validateStandardSchema,
} from '@angular/forms/signals';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleAlert, lucideTag } from '@ng-icons/lucide';
import {
  type Brand,
  optionalHttpsUrlSchema,
  saveBrandRequestSchema,
} from '@quaxly/shared';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmAvatarImports } from '@spartan-ng/helm/avatar';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { firstValueFrom } from 'rxjs';
import { apiErrorMessage } from '../../../../../core/utils/http-error';
import { SchemaErrorPipe } from '../../../../../shared/forms/schema-error.pipe';
import { BrandsApiService } from '../../brands-api.service';

export interface BrandFormDialogContext {
  /** Edit this brand; omit to create one. */
  readonly brand?: Brand;
}

/** Form model: every field is a string; the API turns blanks into null. */
interface BrandFormModel {
  name: string;
  description: string;
  logoUrl: string;
  websiteUrl: string;
}

/** Create or edit a brand. Closes with the saved brand. */
@Component({
  selector: 'app-brand-form-dialog',
  imports: [
    FormRoot,
    FormField,
    NgIcon,
    SchemaErrorPipe,
    HlmAlertImports,
    HlmAvatarImports,
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmInputImports,
    HlmSpinnerImports,
    HlmTextareaImports,
  ],
  providers: [provideIcons({ lucideCircleAlert, lucideTag })],
  templateUrl: './brand-form-dialog.html',
  styleUrl: './brand-form-dialog.css',
})
export class BrandFormDialog {
  private readonly api = inject(BrandsApiService);
  private readonly dialogRef = inject<BrnDialogRef<Brand>>(BrnDialogRef);
  private readonly ctx = injectBrnDialogContext<BrandFormDialogContext>();

  protected readonly editing = this.ctx.brand;
  protected readonly error = signal<string | null>(null);

  private readonly model = signal<BrandFormModel>({
    name: this.editing?.name ?? '',
    description: this.editing?.description ?? '',
    logoUrl: this.editing?.logoUrl ?? '',
    websiteUrl: this.editing?.websiteUrl ?? '',
  });

  protected readonly brandForm = form(
    this.model,
    (path) => {
      required(path.name);
      validateStandardSchema(path, saveBrandRequestSchema);
    },
    { submission: { action: () => this.save() } },
  );

  /** The logo URL once it's a valid https link, for the preview. */
  protected readonly logoPreview = computed(() => {
    const result = optionalHttpsUrlSchema.safeParse(this.model().logoUrl);
    return result.success ? result.data : null;
  });

  private async save(): Promise<undefined> {
    this.error.set(null);
    const body = this.model();
    try {
      const brand = await firstValueFrom(
        this.editing
          ? this.api.update(this.editing.id, body)
          : this.api.create(body),
      );
      this.dialogRef.close(brand);
    } catch (err) {
      this.error.set(
        apiErrorMessage(err) ?? 'Something went wrong. Please try again.',
      );
    }
    return undefined;
  }
}
