# @quaxly/shared (`libs/shared`)

The **API contract** shared by the server and the client: [Zod](https://zod.dev) schemas for every request and response, plus the TypeScript types inferred from them. It's defined once here, enforced by the server, and used by the client.

```ts
import {
  type User,
  type Invitation,
  acceptInvitationRequestSchema,
  PASSWORD_MIN_LENGTH,
} from '@quaxly/shared';
```

It's a non-buildable library: both apps compile it from source through the `@quaxly/shared` path alias in `tsconfig.base.json`, so there's nothing to build or publish.

## What's inside

| Area              | Schemas (runtime)                                                                                                                                                                                                                | Types                                                                                                                                                          |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lib/common`      | `emailSchema`, `newPasswordSchema`, `personNameSchema`, `isoDateTimeSchema`; constants `PASSWORD_MIN_LENGTH` and `PASSWORD_MAX_LENGTH` (also exported Zod-free from `@quaxly/shared/constants`)                                                                                           | `IsoDateTime`, `ApiErrorResponse`                                                                                                                              |
| `lib/auth`        | `loginRequestSchema`, `userSchema`, `userRefSchema`                                                                                                                                                                              | `LoginRequest`, `User`, `UserRef`                                                                                                                              |
| `lib/invitations` | `createInvitationRequestSchema`, `listInvitationsQuerySchema`, `verifyInvitationRequestSchema`, `acceptInvitationRequestSchema`, `invitationSchema`, `invitationListSchema`, `invitationPreviewSchema`, `invitationStatusSchema` | `CreateInvitationRequest`, `ListInvitationsQuery`, `VerifyInvitationRequest`, `AcceptInvitationRequest`, `Invitation`, `InvitationPreview`, `InvitationStatus` |
| `lib/health`      | `healthSchema`                                                                                                                                                                                                                   | `Health`                                                                                                                                                       |

Naming:

- `xxxRequestSchema` is a request body or query, and its type is `z.input<…>`: what you send.
- Resource schemas such as `userSchema` describe responses, and their type is `z.infer<…>`: what you get back.
- Timestamps are ISO 8601 strings, not `Date` objects, because that's what JSON carries.

## How each app uses it

**Server:** each schema is wrapped in a Nest DTO class, which validates requests and responses and generates the OpenAPI docs:

```ts
// apps/server/src/features/invitations/invitations.dto.ts
export class AcceptInvitationDto extends createZodDto(
  acceptInvitationRequestSchema,
) {}
```

**Client:** use the types for HTTP calls and state, and the schemas for form validation that matches the server's rules exactly:

```ts
import type { User, LoginRequest } from '@quaxly/shared';

login(body: LoginRequest) {
  return this.http.post<User>('/api/auth/login', body);
}
```

### Bundle size: prefer `import type` in the client

Types disappear at compile time, so **`import type { … }` costs nothing**. Importing a _schema_ brings Zod's runtime into the bundle: about **+77 kB gzipped** if it lands in the initial bundle, measured on this app. So:

- Use `import type` wherever you only need types. That's most of the client.
- Use schemas at runtime only in lazy-loaded routes, such as the login and accept-invite pages, so Zod stays out of the initial bundle.
- Import constants from `@quaxly/shared/constants` (`lib/common/constants.ts`, no Zod import). Importing a constant from `@quaxly/shared` still pulls in all of Zod, because the schema files run code when they load and the bundler can't drop them.
- If Zod becomes a bundle-size problem, switching the library to `zod/mini` is the next step.

## Adding to the contract

1. Add or edit schemas in `src/lib/<area>/<area>.schemas.ts`, and export the types next to them.
2. Give request and response objects `.meta({ id: 'Name' })`, which becomes their name in the OpenAPI docs.
3. Export the file from `src/index.ts`.
4. Wrap the new schemas with `createZodDto` in the server, and use the types in the client.

Rules, enforced by the Nx module-boundary lint rule and the lib's tsconfig:

- **Platform-neutral only.** No NestJS, Angular, Node APIs, Drizzle or database types; the lib's `tsconfig.lib.json` has no `node` types. The only dependency is `zod`.
- **No secrets or server-only fields**, such as password hashes or token hashes. Everything here describes what crosses the wire.
- The tags are `scope:shared`; the apps are `scope:server` and `scope:client`. Apps may import the shared library but not each other, and the shared library imports nothing else in the workspace.

## Commands

```bash
npx nx test shared   # Jest
npx nx lint shared
```
