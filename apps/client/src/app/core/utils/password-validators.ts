import {
  type PathKind,
  required,
  type SchemaPath,
  type SchemaPathRules,
  validate,
  validateStandardSchema,
} from '@angular/forms/signals';
import { newPasswordSchema } from '@quaxly/shared';

type StringPath<K extends PathKind> = SchemaPath<
  string,
  SchemaPathRules.Supported,
  K
>;

/**
 * Rules for choosing a new password with a confirmation field (accept invite,
 * reset password). The password itself is checked by the shared `newPasswordSchema`
 * (the same rules the API applies); the confirmation is form-only.
 * Error kinds: `standardSchema` on the password; `required` and `passwordMismatch`
 * on the confirmation. `required()` also marks the inputs as required for assistive tech.
 */
export function newPasswordRules<K extends PathKind>(
  password: StringPath<K>,
  confirmPassword: StringPath<K>,
): void {
  required(password);
  validateStandardSchema(password, newPasswordSchema);
  required(confirmPassword);
  validate(confirmPassword, ({ value, valueOf }) =>
    value() && value() !== valueOf(password)
      ? { kind: 'passwordMismatch' }
      : null,
  );
}
