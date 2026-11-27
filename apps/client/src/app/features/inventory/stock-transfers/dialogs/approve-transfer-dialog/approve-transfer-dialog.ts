import { Component, inject, signal } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  required,
  validate,
  validateStandardSchema,
} from '@angular/forms/signals';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleAlert } from '@ng-icons/lucide';
import {
  formatTransferNumber,
  type StockTransfer,
  stockNoteSchema,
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
import { SchemaErrorPipe } from '../../../../../shared/forms/schema-error.pipe';
import { StockTransfersApiService } from '../../stock-transfers-api.service';

export interface ApproveTransferDialogContext {
  readonly transfer: StockTransfer;
}

interface ApproveModel {
  /** `datetime-local` value (local time, no zone). */
  estimatedDeliveryAt: string;
  note: string;
}

/** "2026-11-28T14:05" in local time, for a datetime-local input. */
export function toLocalInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

/**
 * Approve a pending transfer with an estimated delivery time. Approving reserves the
 * items at the source; a 409 (not enough available) stays in the dialog.
 */
@Component({
  selector: 'app-approve-transfer-dialog',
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
    HlmSpinnerImports,
    HlmTextareaImports,
  ],
  providers: [provideIcons({ lucideCircleAlert })],
  templateUrl: './approve-transfer-dialog.html',
  styleUrl: './approve-transfer-dialog.css',
})
export class ApproveTransferDialog {
  private readonly api = inject(StockTransfersApiService);
  private readonly dialogRef = inject<BrnDialogRef<StockTransfer>>(BrnDialogRef);
  protected readonly ctx = injectBrnDialogContext<ApproveTransferDialogContext>();
  protected readonly error = signal<string | null>(null);
  protected readonly number = formatTransferNumber(this.ctx.transfer.number);
  /** The earliest time the picker offers. */
  protected readonly minEta = toLocalInput(new Date());

  private readonly model = signal<ApproveModel>({ estimatedDeliveryAt: '', note: '' });

  protected readonly approveForm = form(
    this.model,
    (path) => {
      required(path.estimatedDeliveryAt);
      validate(path.estimatedDeliveryAt, ({ value }) => {
        const time = new Date(value()).getTime();
        return value() && !(time > Date.now()) ? { kind: 'future' } : null;
      });
      validateStandardSchema(path.note, stockNoteSchema);
    },
    { submission: { action: () => this.save() } },
  );

  private async save(): Promise<undefined> {
    this.error.set(null);
    const { estimatedDeliveryAt, note } = this.model();
    try {
      const transfer = await firstValueFrom(
        this.api.approve(this.ctx.transfer.id, {
          estimatedDeliveryAt: new Date(estimatedDeliveryAt).toISOString(),
          note,
        }),
      );
      this.dialogRef.close(transfer);
    } catch (err) {
      this.error.set(apiErrorMessage(err) ?? 'Something went wrong. Please try again.');
    }
    return undefined;
  }
}
