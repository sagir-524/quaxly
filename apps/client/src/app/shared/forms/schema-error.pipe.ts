import { Pipe, type PipeTransform } from '@angular/core';

/**
 * The message of a field's first shared-schema (Zod) error, for
 * `<hlm-field-error validator="standardSchema">`:
 *
 *   {{ myForm.email().errors() | schemaError }}
 *
 * Pure: `errors()` returns a new array whenever the errors change.
 */
@Pipe({ name: 'schemaError' })
export class SchemaErrorPipe implements PipeTransform {
  transform(errors: readonly { kind: string; message?: string }[]): string {
    return errors.find((e) => e.kind === 'standardSchema')?.message ?? '';
  }
}
