import { Component, input } from '@angular/core';
import { type FieldTree, FormField } from '@angular/forms/signals';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { SchemaErrorPipe } from '../schema-error.pipe';
import type { AddressModel } from './address-model';

/**
 * The inputs of a postal address, bound to an `AddressModel` sub-form. The parent
 * form validates it with the shared `addressSchema` (`validateStandardSchema`).
 */
@Component({
  selector: 'app-address-fields',
  imports: [FormField, SchemaErrorPipe, HlmFieldImports, HlmInputImports],
  templateUrl: './address-fields.html',
  styleUrl: './address-fields.css',
})
export class AddressFields {
  readonly field = input.required<FieldTree<AddressModel>>();
  /** Prefix for the input ids, unique on the page. */
  readonly idPrefix = input('address');
}
