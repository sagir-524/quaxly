---
paths:
  - 'apps/client/**'
---

# Client forms: validate with the shared schemas

Validation rules that the API also enforces live once, in `@quaxly/shared` (Zod), and the signal forms reuse them through Standard Schema. Don't re-implement them with Angular validators (`email`, `minLength`, `maxLength`, `pattern`) or local regexes. Copies drift: a client regex that differs from the server's lets the form accept values the API then rejects.

## How

- Type the form model with the shared request type when the form matches the request one to one (`signal<LoginRequest>(…)`), and validate the whole form:
  `validateStandardSchema(path, loginRequestSchema)`. Issues land on the matching fields by path.
- When the model differs from the request (e.g. the profile form keeps every field as a string while the API takes nulls and a nested address), validate field by field with the shared field schemas (`optionalHttpsUrlSchema`, `optionalPhoneSchema`, `personNameSchema`, `addressSchema`, …). For conditional parts, return the schema or `undefined` from the logic function:
  `validateStandardSchema(path.address, ({ value }) => hasAddress(value()) ? addressSchema : undefined)`.
- Need a rule for a single field that the shared lib doesn't export yet? Add a field schema to `libs/shared` and use it in the request schema too. Don't write it in the component.
- Show the schema's message with the `schemaError` pipe (`shared/forms/schema-error.pipe.ts`), directly inside the `hlmField` (not wrapped in another component, so spartan links it via `aria-describedby`):

  ```html
  <hlm-field-error validator="standardSchema">
    {{ loginForm.email().errors() | schemaError }}
  </hlm-field-error>
  ```

## What stays as Angular validators

- `required()` on required inputs. It sets the field's required state (the `required` attribute for assistive tech). Its message isn't shown, because the schema's `minLength(1, { error: 'Enter …', abort: true })` provides it.
- Form-only rules that aren't part of the API contract, e.g. "confirm password matches" (`passwordMismatch`) or fields like `confirmPassword`. These keep their own `<hlm-field-error validator="…">` messages.

## Writing shared schemas

- `libs/shared` uses `zod/mini` (`import * as z from 'zod/mini'`), not classic `zod`. Mini tree-shakes to a few KB, while classic Zod adds ~90 KB gzipped to the client. The server-only env schema may keep classic `zod`.
- Messages are user-facing ("Enter your email.", "Use at least 12 characters."). The forms show them and the API returns them in 400 responses.
- Required text gets an aborting empty check first, so an empty field shows one message instead of several.
- Name request/response schemas for the OpenAPI docs with `named(schema, 'Id')` from `common.schemas.ts`.
