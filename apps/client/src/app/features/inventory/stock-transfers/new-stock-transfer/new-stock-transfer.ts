import { Component, computed, inject, input, type OnInit, signal } from '@angular/core';
import {
  applyEach,
  form,
  FormField,
  FormRoot,
  required,
  validateStandardSchema,
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideArrowLeft, lucideCircleAlert, lucidePlus } from '@ng-icons/lucide';
import {
  createStockTransferRequestSchema,
  formatTransferNumber,
  STOCK_TRANSFER_MAX_ITEMS,
} from '@quaxly/shared';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { firstValueFrom } from 'rxjs';
import { apiErrorMessage } from '../../../../core/utils/http-error';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { SchemaErrorPipe } from '../../../../shared/forms/schema-error.pipe';
import { isUuid } from '../../../../shared/list/list-query';
import { WarehouseField } from '../../stock/components/warehouse-field/warehouse-field';
import { StockApiService } from '../../stock/stock-api.service';
import { WarehousesApiService } from '../../warehouses/warehouses-api.service';
import {
  TransferItemRow,
  type TransferItemModel,
} from '../components/transfer-item-row/transfer-item-row';
import { StockTransfersApiService } from '../stock-transfers-api.service';

interface NewTransferModel {
  fromWarehouseId: string;
  toWarehouseId: string;
  items: TransferItemModel[];
  note: string;
}

const emptyItem = (productBrandId = ''): TransferItemModel => ({
  productBrandId,
  quantity: '',
});

/**
 * Request a transfer of one or more items between two warehouses. `?from=` and
 * `?item=` (from a stock row) prefill the source and the first item.
 */
@Component({
  selector: 'app-new-stock-transfer',
  imports: [
    FormRoot,
    FormField,
    NgIcon,
    PageHeader,
    RouterLink,
    SchemaErrorPipe,
    TransferItemRow,
    WarehouseField,
    HlmAlertImports,
    HlmButtonImports,
    HlmFieldImports,
    HlmSkeletonImports,
    HlmSpinnerImports,
    HlmTextareaImports,
  ],
  providers: [provideIcons({ lucideArrowLeft, lucideCircleAlert, lucidePlus })],
  templateUrl: './new-stock-transfer.html',
  styleUrl: './new-stock-transfer.css',
})
export class NewStockTransfer implements OnInit {
  private readonly api = inject(StockTransfersApiService);
  private readonly router = inject(Router);

  /** Query params (component input binding). */
  readonly from = input<string>();
  readonly item = input<string>();

  protected readonly error = signal<string | null>(null);
  protected readonly maxItems = STOCK_TRANSFER_MAX_ITEMS;

  private readonly model = signal<NewTransferModel>({
    fromWarehouseId: '',
    toWarehouseId: '',
    items: [emptyItem()],
    note: '',
  });

  private readonly warehouses = inject(WarehousesApiService).all();
  protected readonly warehousesLoaded = computed(() => this.warehouses.hasValue());
  protected readonly warehousesFailed = computed(() => !!this.warehouses.error());
  protected readonly fromOptions = computed(() =>
    (this.warehouses.value()?.items ?? []).filter((w) => w.status === 'active'),
  );
  protected readonly toOptions = computed(() =>
    this.fromOptions().filter((w) => w.id !== this.model().fromWarehouseId),
  );
  protected readonly fromWarehouseId = computed(() => this.model().fromWarehouseId);

  /** The linked item's level, to name it in the first row's search. */
  private readonly prefill = inject(StockApiService).level(() => {
    const from = this.from();
    const item = this.item();
    return from && item && isUuid(from) && isUuid(item)
      ? { warehouseId: from, productBrandId: item }
      : undefined;
  });
  /** True while the linked item is still loading (the rows wait for its name). */
  protected readonly prefilling = computed(
    () => !!this.item() && !!this.from() && this.prefill.isLoading(),
  );
  protected readonly prefillSearch = computed(() =>
    this.prefill.hasValue()
      ? this.prefill.value()?.items[0]?.productBrand.productName
      : undefined,
  );

  protected readonly transferForm = form(
    this.model,
    (path) => {
      required(path.fromWarehouseId);
      required(path.toWarehouseId);
      applyEach(path.items, (item) => {
        required(item.productBrandId);
        required(item.quantity);
      });
      validateStandardSchema(path, createStockTransferRequestSchema);
    },
    { submission: { action: () => this.save() } },
  );

  /** Prefills from a stock row link (route inputs are set by now). */
  ngOnInit(): void {
    const from = this.from();
    const item = this.item();
    this.model.update((m) => ({
      ...m,
      fromWarehouseId: from && isUuid(from) ? from : m.fromWarehouseId,
      items: item && isUuid(item) ? [emptyItem(item)] : m.items,
    }));
  }

  protected addItem(): void {
    this.model.update((m) => ({ ...m, items: [...m.items, emptyItem()] }));
  }

  protected removeItem(index: number): void {
    this.model.update((m) => ({
      ...m,
      items: m.items.filter((_, i) => i !== index),
    }));
  }

  private async save(): Promise<undefined> {
    this.error.set(null);
    try {
      const transfer = await firstValueFrom(this.api.create(this.model()));
      toast.success(
        `Transfer ${formatTransferNumber(transfer.number)} requested. It's waiting for approval.`,
      );
      await this.router.navigate(['/inventory/transfers', transfer.id]);
    } catch (err) {
      this.error.set(apiErrorMessage(err) ?? 'Something went wrong. Please try again.');
    }
    return undefined;
  }
}
