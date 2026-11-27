import { Component, inject, signal } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  required,
  validateStandardSchema,
} from '@angular/forms/signals';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleAlert, lucideMapPin, lucideX } from '@ng-icons/lucide';
import {
  type SaveSupplierRequest,
  saveSupplierRequestSchema,
  type Supplier,
  supplierDetailsSchema,
} from '@quaxly/shared';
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
import { AddressFields } from '../../../../../shared/forms/address-fields/address-fields';
import {
  type AddressModel,
  toAddressModel,
} from '../../../../../shared/forms/address-fields/address-model';
import { SchemaErrorPipe } from '../../../../../shared/forms/schema-error.pipe';
import { SuppliersApiService } from '../../suppliers-api.service';

export interface SupplierFormDialogContext {
  /** Edit this supplier; omit to create one. */
  readonly supplier?: Supplier;
}

/** Form model: every field is a string; the API turns blanks into null. */
interface SupplierFormModel {
  name: string;
  contactName: string;
  email: string;
  phone: string;
  websiteUrl: string;
  notes: string;
  address: AddressModel;
}

/**
 * Create or edit a supplier. The address is optional: it's only shown, validated
 * and sent once "Add address" is clicked. Closes with the saved supplier.
 */
@Component({
  selector: 'app-supplier-form-dialog',
  imports: [
    FormRoot,
    FormField,
    NgIcon,
    SchemaErrorPipe,
    AddressFields,
    HlmAlertImports,
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmInputImports,
    HlmSpinnerImports,
    HlmTextareaImports,
  ],
  providers: [provideIcons({ lucideCircleAlert, lucideMapPin, lucideX })],
  templateUrl: './supplier-form-dialog.html',
  styleUrl: './supplier-form-dialog.css',
})
export class SupplierFormDialog {
  private readonly api = inject(SuppliersApiService);
  private readonly dialogRef = inject<BrnDialogRef<Supplier>>(BrnDialogRef);
  private readonly ctx = injectBrnDialogContext<SupplierFormDialogContext>();

  protected readonly editing = this.ctx.supplier;
  protected readonly error = signal<string | null>(null);
  protected readonly withAddress = signal(!!this.editing?.address);

  private readonly model = signal<SupplierFormModel>({
    name: this.editing?.name ?? '',
    contactName: this.editing?.contactName ?? '',
    email: this.editing?.email ?? '',
    phone: this.editing?.phone ?? '',
    websiteUrl: this.editing?.websiteUrl ?? '',
    notes: this.editing?.notes ?? '',
    address: toAddressModel(this.editing?.address),
  });

  protected readonly supplierForm = form(
    this.model,
    (path) => {
      required(path.name);
      // Without an address, only the other fields are checked.
      validateStandardSchema(path, () =>
        this.withAddress() ? saveSupplierRequestSchema : supplierDetailsSchema,
      );
    },
    { submission: { action: () => this.save() } },
  );

  protected setWithAddress(on: boolean): void {
    this.withAddress.set(on);
    if (!on) {
      this.model.update((m) => ({ ...m, address: toAddressModel(null) }));
    }
  }

  private async save(): Promise<undefined> {
    this.error.set(null);
    const { address, ...details } = this.model();
    const body: SaveSupplierRequest = {
      ...details,
      address: this.withAddress() ? address : null,
    };
    try {
      const supplier = await firstValueFrom(
        this.editing
          ? this.api.update(this.editing.id, body)
          : this.api.create(body),
      );
      this.dialogRef.close(supplier);
    } catch (err) {
      this.error.set(
        apiErrorMessage(err) ?? 'Something went wrong. Please try again.',
      );
    }
    return undefined;
  }
}
