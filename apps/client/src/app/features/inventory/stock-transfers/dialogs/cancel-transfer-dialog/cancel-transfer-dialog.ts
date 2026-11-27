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
import {
  type CancelStockTransferRequest,
  cancelStockTransferRequestSchema,
  formatTransferNumber,
  type StockTransfer,
} from '@quaxly/shared';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { firstValueFrom } from 'rxjs';
import { apiErrorMessage } from '../../../../../core/utils/http-error';
import { SchemaErrorPipe } from '../../../../../shared/forms/schema-error.pipe';
import { StockTransfersApiService } from '../../stock-transfers-api.service';

export interface CancelTransferDialogContext {
  readonly transfer: StockTransfer;
  /** An approver turning down a pending request: worded as "Decline". */
  readonly decline: boolean;
}

/** Cancel (or decline) a transfer before pickup, with a required reason. */
@Component({
  selector: 'app-cancel-transfer-dialog',
  imports: [
    FormRoot,
    FormField,
    NgIcon,
    SchemaErrorPipe,
    HlmAlertImports,
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmSpinnerImports,
    HlmTextareaImports,
  ],
  providers: [provideIcons({ lucideCircleAlert })],
  templateUrl: './cancel-transfer-dialog.html',
  styleUrl: './cancel-transfer-dialog.css',
})
export class CancelTransferDialog {
  private readonly api = inject(StockTransfersApiService);
  private readonly dialogRef = inject<BrnDialogRef<StockTransfer>>(BrnDialogRef);
  protected readonly ctx = injectBrnDialogContext<CancelTransferDialogContext>();
  protected readonly error = signal<string | null>(null);
  protected readonly number = formatTransferNumber(this.ctx.transfer.number);
  protected readonly verb = this.ctx.decline ? 'Decline' : 'Cancel';

  private readonly model = signal<CancelStockTransferRequest>({ reason: '' });

  protected readonly cancelForm = form(
    this.model,
    (path) => {
      required(path.reason);
      validateStandardSchema(path, cancelStockTransferRequestSchema);
    },
    { submission: { action: () => this.save() } },
  );

  private async save(): Promise<undefined> {
    this.error.set(null);
    try {
      const transfer = await firstValueFrom(
        this.api.cancel(this.ctx.transfer.id, this.model()),
      );
      this.dialogRef.close(transfer);
    } catch (err) {
      this.error.set(apiErrorMessage(err) ?? 'Something went wrong. Please try again.');
    }
    return undefined;
  }
}
