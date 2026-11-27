import { DecimalPipe } from '@angular/common';
import { Component, computed, input, type OnInit, output } from '@angular/core';
import { type FieldTree, FormField } from '@angular/forms/signals';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideTrash2 } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { SchemaErrorPipe } from '../../../../../shared/forms/schema-error.pipe';
import { StockItemField } from '../../../stock/components/stock-item-field/stock-item-field';
import { injectStockPickers, quantityValue } from '../../../stock/stock-pickers';

export interface TransferItemModel {
  productBrandId: string;
  quantity: string;
}

/**
 * One item line of a transfer request: a searchable item picker, the quantity and
 * how much of the item is available at the source warehouse.
 */
@Component({
  selector: 'app-transfer-item-row',
  imports: [
    DecimalPipe,
    FormField,
    NgIcon,
    SchemaErrorPipe,
    StockItemField,
    HlmButtonImports,
    HlmFieldImports,
    HlmInputImports,
  ],
  providers: [provideIcons({ lucideTrash2 })],
  host: { class: 'block' },
  templateUrl: './transfer-item-row.html',
  styleUrl: './transfer-item-row.css',
})
export class TransferItemRow implements OnInit {
  readonly field = input.required<FieldTree<TransferItemModel>>();
  readonly index = input.required<number>();
  readonly fromWarehouseId = input.required<string>();
  readonly removable = input(true);
  /** Starting search of the item picker (when prefilled from a link). */
  readonly initialSearch = input<string>();
  readonly remove = output<void>();

  protected readonly pickers = injectStockPickers(
    {},
    computed(() => this.field().productBrandId().value()),
  );
  protected readonly atSource = this.pickers.stockIn(this.fromWarehouseId);
  /** More is asked for than the source has available (approval would fail). */
  protected readonly exceedsAvailable = computed(() => {
    const amounts = this.atSource();
    const quantity = quantityValue(this.field().quantity().value());
    return amounts !== null && quantity !== null && quantity > amounts.available;
  });

  ngOnInit(): void {
    const search = this.initialSearch();
    if (search) this.pickers.itemSearch.set(search);
  }
}
