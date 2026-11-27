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
import { saveWarehouseRequestSchema, type Warehouse } from '@quaxly/shared';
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
import { WarehousesApiService } from '../../warehouses-api.service';

export interface WarehouseFormDialogContext {
  /** Edit this warehouse; omit to create one. */
  readonly warehouse?: Warehouse;
}

/** Form model: every field is a string; the API turns blanks into null. */
interface WarehouseFormModel {
  name: string;
  description: string;
  phone: string;
  address: AddressModel;
}

/** Create or edit a warehouse and its address. Closes with the saved warehouse. */
@Component({
  selector: 'app-warehouse-form-dialog',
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
  providers: [provideIcons({ lucideCircleAlert })],
  templateUrl: './warehouse-form-dialog.html',
  styleUrl: './warehouse-form-dialog.css',
})
export class WarehouseFormDialog {
  private readonly api = inject(WarehousesApiService);
  private readonly dialogRef = inject<BrnDialogRef<Warehouse>>(BrnDialogRef);
  private readonly ctx = injectBrnDialogContext<WarehouseFormDialogContext>();

  protected readonly editing = this.ctx.warehouse;
  protected readonly error = signal<string | null>(null);

  private readonly model = signal<WarehouseFormModel>({
    name: this.editing?.name ?? '',
    description: this.editing?.description ?? '',
    phone: this.editing?.phone ?? '',
    address: toAddressModel(this.editing?.address),
  });

  protected readonly warehouseForm = form(
    this.model,
    (path) => {
      required(path.name);
      required(path.address.line1);
      required(path.address.city);
      required(path.address.country);
      validateStandardSchema(path, saveWarehouseRequestSchema);
    },
    { submission: { action: () => this.save() } },
  );

  private async save(): Promise<undefined> {
    this.error.set(null);
    const body = this.model();
    try {
      const warehouse = await firstValueFrom(
        this.editing
          ? this.api.update(this.editing.id, body)
          : this.api.create(body),
      );
      this.dialogRef.close(warehouse);
    } catch (err) {
      this.error.set(
        apiErrorMessage(err) ?? 'Something went wrong. Please try again.',
      );
    }
    return undefined;
  }
}
