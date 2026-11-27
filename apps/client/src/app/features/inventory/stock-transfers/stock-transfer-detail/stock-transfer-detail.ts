import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowLeft,
  lucideArrowRight,
  lucideCheck,
  lucideHistory,
  lucidePackageCheck,
  lucideTruck,
  lucideX,
} from '@ng-icons/lucide';
import {
  formatTransferNumber,
  type StockTransfer,
  type StockTransferStatus,
} from '@quaxly/shared';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { tap } from 'rxjs';
import { AuthService } from '../../../../core/services/auth.service';
import {
  ConfirmDialog,
  type ConfirmDialogContext,
} from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { injectOpenDialog } from '../../../../shared/components/open-dialog';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { itemName } from '../../stock/stock-pickers';
import {
  ApproveTransferDialog,
  type ApproveTransferDialogContext,
} from '../dialogs/approve-transfer-dialog/approve-transfer-dialog';
import {
  CancelTransferDialog,
  type CancelTransferDialogContext,
} from '../dialogs/cancel-transfer-dialog/cancel-transfer-dialog';
import {
  TRANSFER_EVENT_LABELS,
  TRANSFER_STATUS_BADGES,
  TRANSFER_STATUS_LABELS,
} from '../stock-transfer-labels';
import { StockTransfersApiService, type TransferStep } from '../stock-transfers-api.service';

/** The next processing step from each status, and how it's worded. */
const NEXT_STEP: Partial<
  Record<StockTransferStatus, { step: TransferStep; label: string; done: string; icon: string }>
> = {
  approved: { step: 'pickup', label: 'Mark picked up', done: 'picked up', icon: 'lucideTruck' },
  picked_up: { step: 'deliver', label: 'Mark delivered', done: 'delivered', icon: 'lucidePackageCheck' },
  delivered: { step: 'receive', label: 'Mark received', done: 'received', icon: 'lucideCheck' },
};

const STEP_CONFIRM: Record<TransferStep, (t: StockTransfer) => string> = {
  pickup: (t) => `Confirm the items have left ${t.fromWarehouse.name}. The transfer can't be cancelled after this.`,
  deliver: (t) => `Confirm the items have arrived at ${t.toWarehouse.name}.`,
  receive: (t) =>
    `Confirm ${t.toWarehouse.name} has checked in every item. The stock moves from ${t.fromWarehouse.name} to ${t.toWarehouse.name}.`,
};

/** One transfer: route, items, status history and the actions its status allows. */
@Component({
  selector: 'app-stock-transfer-detail',
  imports: [
    DatePipe,
    DecimalPipe,
    NgIcon,
    PageHeader,
    RouterLink,
    HlmBadgeImports,
    HlmButtonImports,
    HlmEmptyImports,
    HlmSkeletonImports,
    HlmTableImports,
  ],
  providers: [
    provideIcons({
      lucideArrowLeft,
      lucideArrowRight,
      lucideCheck,
      lucideHistory,
      lucidePackageCheck,
      lucideTruck,
      lucideX,
    }),
  ],
  templateUrl: './stock-transfer-detail.html',
  styleUrl: './stock-transfer-detail.css',
})
export class StockTransferDetail {
  private readonly api = inject(StockTransfersApiService);
  private readonly auth = inject(AuthService);
  private readonly openDialog = injectOpenDialog();

  /** Route param (component input binding). */
  readonly id = input.required<string>();

  protected readonly transfer = this.api.get(() => this.id());

  protected readonly statusLabels = TRANSFER_STATUS_LABELS;
  protected readonly statusBadges = TRANSFER_STATUS_BADGES;
  protected readonly eventLabels = TRANSFER_EVENT_LABELS;
  protected readonly transferNumber = formatTransferNumber;
  protected readonly itemName = itemName;

  private readonly status = computed(() =>
    this.transfer.hasValue() ? this.transfer.value()?.status : undefined,
  );
  private readonly canApprove = computed(() => this.auth.can('stock-transfers.approve'));

  protected readonly showApprove = computed(
    () => this.canApprove() && this.status() === 'pending',
  );
  /** Cancel (or decline) is open to requesters and approvers before pickup. */
  protected readonly showCancel = computed(
    () =>
      (this.canApprove() || this.auth.can('stock-transfers.request')) &&
      (this.status() === 'pending' || this.status() === 'approved'),
  );
  /** An approver turning down a pending request sees "Decline". */
  protected readonly cancelLabel = computed(() =>
    this.canApprove() && this.status() === 'pending' ? 'Decline' : 'Cancel transfer',
  );
  protected readonly nextStep = computed(() => {
    const status = this.status();
    return status && this.auth.can('stock-transfers.process') ? NEXT_STEP[status] : undefined;
  });

  protected approve(transfer: StockTransfer): void {
    this.openDialog<StockTransfer, ApproveTransferDialogContext>(
      ApproveTransferDialog,
      { transfer },
      { contentClass: 'sm:max-w-lg' },
    ).subscribe((updated) => {
      if (!updated) return;
      this.transfer.set(updated);
      toast.success(`${this.transferNumber(updated.number)} approved. The stock is reserved.`);
    });
  }

  protected cancel(transfer: StockTransfer): void {
    const decline = this.cancelLabel() === 'Decline';
    this.openDialog<StockTransfer, CancelTransferDialogContext>(
      CancelTransferDialog,
      { transfer, decline },
      { contentClass: 'sm:max-w-lg' },
    ).subscribe((updated) => {
      if (!updated) return;
      this.transfer.set(updated);
      toast.success(
        `${this.transferNumber(updated.number)} ${decline ? 'declined' : 'cancelled'}.`,
      );
    });
  }

  protected advance(transfer: StockTransfer): void {
    const next = this.nextStep();
    if (!next) return;
    this.openDialog<boolean, ConfirmDialogContext>(ConfirmDialog, {
      title: `${next.label} ${this.transferNumber(transfer.number)}?`,
      description: STEP_CONFIRM[next.step](transfer),
      confirmLabel: next.label,
      action: () =>
        this.api.step(transfer.id, next.step).pipe(tap((t) => this.transfer.set(t))),
    }).subscribe((done) => {
      if (done) toast.success(`${this.transferNumber(transfer.number)} marked ${next.done}.`);
    });
  }
}
