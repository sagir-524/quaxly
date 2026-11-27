import { Component, input } from '@angular/core';
import { type FieldTree, FormField } from '@angular/forms/signals';
import type { StockItem } from '@quaxly/shared';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { SchemaErrorPipe } from '../../../../../shared/forms/schema-error.pipe';
import { SearchInput } from '../../../../../shared/list/search-input/search-input';
import { type injectStockPickers, itemName } from '../../stock-pickers';

/**
 * A searchable product-item picker bound to a string (id) field; plain text when
 * the item is fixed.
 */
@Component({
  selector: 'app-stock-item-field',
  imports: [
    FormField,
    SchemaErrorPipe,
    SearchInput,
    HlmFieldImports,
    HlmNativeSelectImports,
    HlmSkeletonImports,
  ],
  host: { '(keydown.enter)': 'keepFormOpen($event)' },
  templateUrl: './stock-item-field.html',
  styleUrl: './stock-item-field.css',
})
export class StockItemField {
  readonly field = input.required<FieldTree<string>>();
  readonly fieldId = input.required<string>();
  readonly pickers = input.required<ReturnType<typeof injectStockPickers>>();
  /** Set when the item is fixed: shown instead of the picker. */
  readonly fixedItem = input<StockItem>();

  protected readonly itemName = itemName;

  /** Enter in the item search filters the list; it must not submit the dialog's form. */
  protected keepFormOpen(event: Event): void {
    if ((event.target as HTMLInputElement).type === 'search') event.preventDefault();
  }
}
