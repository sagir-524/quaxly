import { Component, input } from '@angular/core';
import { type FieldTree, FormField } from '@angular/forms/signals';
import type { Warehouse } from '@quaxly/shared';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { SchemaErrorPipe } from '../../../../../shared/forms/schema-error.pipe';

/** A warehouse picker bound to a string (id) field; plain text when the warehouse is fixed. */
@Component({
  selector: 'app-warehouse-field',
  imports: [
    FormField,
    SchemaErrorPipe,
    HlmFieldImports,
    HlmNativeSelectImports,
    HlmSkeletonImports,
  ],
  templateUrl: './warehouse-field.html',
  styleUrl: './warehouse-field.css',
})
export class WarehouseField {
  readonly field = input.required<FieldTree<string>>();
  readonly fieldId = input.required<string>();
  readonly label = input('Warehouse');
  /** Active warehouses to offer; undefined while loading. */
  readonly options = input<readonly Warehouse[] | undefined>();
  readonly failed = input(false);
  /** Set when the warehouse is fixed: shown instead of the picker. */
  readonly fixedName = input<string>();
}
