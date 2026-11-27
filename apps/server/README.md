# Quaxly API (`apps/server`)

The NestJS backend of Quaxly. It serves a JSON API under `/api`, backed by PostgreSQL (Drizzle ORM) and Redis (sessions and background jobs).

It's an internal application: there is no public registration. One superadmin is seeded, and everyone else joins by email invitation and sets their own password.

- [Quick start](#quick-start)
- [Local services and URLs](#local-services-and-urls)
- [Trying it out](#trying-it-out)
- [Configuration](#configuration)
- [Commands](#commands)
- [Project structure](#project-structure)
- [Authentication](#authentication)
- [Invitations](#invitations)
- [Email](#email)
- [Logging](#logging)
- [Database](#database)
- [Validation and API docs](#validation-and-api-docs)
- [Testing](#testing)
- [Docker and production](#docker-and-production)
- [Troubleshooting](#troubleshooting)

## Quick start

Prerequisites: Node.js 24+, npm 11+, and Docker. Run all commands from the **repository root**.

```bash
# 1. Install dependencies (once)
npm install

# 2. Create your local config (once)
cp apps/server/.env.example apps/server/.env
#    Then edit apps/server/.env and fill in:
#      JWT_ACCESS_SECRET / JWT_REFRESH_SECRET   → two different values from: openssl rand -base64 48
#      SEED_SUPERADMIN_PASSWORD                 → at least 12 characters

# 3. Start Postgres, Redis and Mailpit in Docker
npm run docker:dev

# 4. Create the tables, then the superadmin
npm run db:migrate
npm run db:seed

# 5. Start the API with live reload
npm run start:server
```

The API is now at http://localhost:3000/api. Interactive docs are at http://localhost:3000/api/docs.

Day to day you only need steps 3 and 5. Run `npm run db:migrate` again whenever new migrations arrive.

To stop, press `Ctrl+C` for the API. `docker compose down` stops the services and keeps their data; `docker compose down -v` also deletes it.

## Local services and URLs

| Service                   | URL / address                          | Notes                                                                  |
| ------------------------- | -------------------------------------- | ---------------------------------------------------------------------- |
| API                       | http://localhost:3000/api              | `npm run start:server`                                                 |
| API docs (Scalar)         | http://localhost:3000/api/docs         | Try requests from the browser. Needs `OPENAPI_ENABLED=true`            |
| OpenAPI spec              | http://localhost:3000/api/openapi.json | Also `/api/openapi.yaml`                                               |
| Health check              | http://localhost:3000/api/health       | Reports database and Redis status                                      |
| **Mailpit (email inbox)** | **http://localhost:8025**              | Every email the API sends lands here                                   |
| Mailpit SMTP              | `localhost:1025`                       | What the API sends to (`SMTP_URL`)                                     |
| PostgreSQL 18             | `localhost:5433`                       | User, password and database: `quaxly`. Browse with `npm run db:studio` |
| Redis 8                   | `localhost:6380`                       | `docker compose exec redis redis-cli`                                  |

Postgres and Redis use non-default host ports (5433, 6380) so they don't clash with copies already installed on your machine. Override them with `POSTGRES_PORT`, `REDIS_PORT`, `MAILPIT_SMTP_PORT` and `MAILPIT_UI_PORT` in a root `.env` file read by Docker Compose.

### Mailpit

Mailpit is a fake mail server for development. It accepts every email the API sends, **whatever the recipient address**, and shows it in a web inbox at http://localhost:8025. Nothing is delivered to real mailboxes, so inviting `anyone@example.com` is safe. You can open each email as HTML or plain text, and look at its headers and raw source.

## Trying it out

**Log in as the superadmin.** The email and password are `SEED_SUPERADMIN_EMAIL` (default `admin@quaxly.local`) and `SEED_SUPERADMIN_PASSWORD` from `apps/server/.env`.

From the API docs at http://localhost:3000/api/docs, call `POST /auth/login`. The browser stores the auth cookies, so the protected endpoints work from the docs page after that.

With curl, keep the cookies in a cookie jar:

```bash
curl -c jar.txt -H 'content-type: application/json' \
  -d '{"email":"admin@quaxly.local","password":"<SEED_SUPERADMIN_PASSWORD>"}' \
  http://localhost:3000/api/auth/login

curl -b jar.txt http://localhost:3000/api/auth/me
curl -b jar.txt -c jar.txt -X POST http://localhost:3000/api/auth/refresh
curl -b jar.txt -c jar.txt -X POST http://localhost:3000/api/auth/logout
```

**Invite someone:**

1. Send the invitation:
   ```bash
   curl -b jar.txt -H 'content-type: application/json' \
     -d '{"email":"jane@example.com","name":"Jane"}' http://localhost:3000/api/invitations
   ```
2. Open http://localhost:8025. The email arrives within about a second. Its link looks like `http://localhost:4200/accept-invite?token=…`; copy the token.
3. Optionally check the token and see who it is for: `POST /api/invitations/verify` with `{"token":"…"}`.
4. Accept it: `POST /api/invitations/accept` with `{"token":"…","name":"Jane Doe","password":"at-least-12-chars"}`. The account is created and Jane is logged in, with cookies set.

## Configuration

All configuration comes from environment variables. Locally they're read from `apps/server/.env` (git-ignored; `.env.local` overrides it). In containers they come from the real environment.

Every variable is validated at startup against [`src/core/config/env.schema.ts`](src/core/config/env.schema.ts). The server refuses to start, with a readable error, if something is missing or invalid. In code, read config through `AppConfigService`; `config.get('REDIS_URL')` is fully typed.

| Variable                  | Required | Default       | Description                                                                 |
| ------------------------- | -------- | ------------- | --------------------------------------------------------------------------- |
| `NODE_ENV`                |          | `development` | `development`, `production` or `test`                                       |
| `PORT`                    |          | `3000`        | HTTP port. Routes are under `/api`                                          |
| `LOG_LEVEL`               |          | `info`        | `fatal`, `error`, `warn`, `info`, `debug`, `trace` or `silent`              |
| `DATABASE_URL`            | yes      |               | `postgres://user:pass@host:port/db`                                         |
| `REDIS_URL`               | yes      |               | `redis://` or `rediss://` (TLS)                                             |
| `OPENAPI_ENABLED`         |          | `true`        | Serve `/api/docs` and `/api/openapi.json`                                   |
| `APP_URL`                 | yes      |               | Public URL of the client app, used for links in emails                      |
| `JWT_ACCESS_SECRET`       | yes      |               | At least 32 characters                                                      |
| `JWT_REFRESH_SECRET`      | yes      |               | At least 32 characters, and different from the access secret                |
| `JWT_ACCESS_TTL_SECONDS`  |          | `900`         | Access-token lifetime (15 min)                                              |
| `JWT_REFRESH_TTL_SECONDS` |          | `604800`      | Refresh-token and session lifetime (7 days)                                 |
| `COOKIE_SECURE`           |          | prod: `true`  | Send cookies only over HTTPS. Defaults to `true` when `NODE_ENV=production` |
| `COOKIE_DOMAIN`           |          |               | Cookie domain, if the API and client share a parent domain                  |
| `SMTP_URL`                | yes      |               | `smtp://user:pass@host:587` (STARTTLS) or `smtps://user:pass@host:465`      |
| `MAIL_FROM`               | yes      |               | Default sender, e.g. `Quaxly <no-reply@example.com>`                        |
| `INVITE_TTL_HOURS`        |          | `72`          | How long an invitation link stays valid                                     |

`npm run db:seed` also reads these, but the API doesn't:

| Variable                   | Default       | Description            |
| -------------------------- | ------------- | ---------------------- |
| `SEED_SUPERADMIN_EMAIL`    |               | Superadmin login email |
| `SEED_SUPERADMIN_NAME`     | `Super Admin` | Display name           |
| `SEED_SUPERADMIN_PASSWORD` |               | At least 12 characters |

When you add a variable, add it to `env.schema.ts`, `.env.example`, and the `server` service in `docker-compose.yml` if it's needed there.

## Commands

Run these from the repository root. The npm scripts are shortcuts for Nx targets.

| npm script             | Nx target                   | What it does                              |
| ---------------------- | --------------------------- | ----------------------------------------- |
| `npm run start:server` | `nx serve server`           | Build and run with live reload            |
| `npm run docker:dev`   |                             | Start Postgres, Redis and Mailpit         |
| `npm run db:generate`  | `nx run server:db-generate` | Write a SQL migration from schema changes |
| `npm run db:migrate`   | `nx run server:db-migrate`  | Apply pending migrations                  |
| `npm run db:seed`      | `nx run server:db-seed`     | Create the superadmin (idempotent)        |
| `npm run db:studio`    | `nx run server:db-studio`   | Browse the database in Drizzle Studio     |
|                        | `nx build server`           | Production bundle in `dist/apps/server`   |
|                        | `nx test server`            | Unit tests (Jest)                         |
|                        | `nx lint server`            | ESLint                                    |
|                        | `nx docker-build server`    | Build the `quaxly-server` Docker image    |

Prefix Nx commands with `npx`, for example `npx nx test server`.

## Project structure

```
apps/server/
├── drizzle/                  # generated SQL migrations (committed)
│                             # (API request/response schemas live in libs/shared → @quaxly/shared)
├── drizzle.config.ts         # drizzle-kit config
├── Dockerfile
└── src/
    ├── main.ts               # bootstrap: logger, cookie parser, /api prefix, OpenAPI, Socket.IO adapter
    ├── openapi.ts
    ├── app/                  # root AppModule, global pipes/interceptors/filters
    ├── core/                 # reusable infrastructure, no business logic
    │   ├── config/           #   env schema + typed AppConfigService
    │   ├── database/         #   Drizzle client, schema/, seed.ts
    │   ├── redis/            #   shared ioredis client (@InjectRedis)
    │   ├── queue/            #   BullMQ connection
    │   ├── mail/             #   queued email (@nestjs/mail + BullMQ)
    │   ├── realtime/         #   Socket.IO adapter over Redis pub/sub (multi-instance)
    │   ├── logging/          #   pino structured logs + request ID
    │   └── crypto/           #   password hashing (argon2id)
    └── features/             # business features
        ├── auth/             #   login, refresh, logout, me (Passport)
        ├── invitations/      #   invite, verify, accept, decline, list, revoke
        ├── notifications/    #   stored notifications + live push
        ├── realtime/         #   authenticated Socket.IO gateway, RealtimeService
        └── health/
```

Rules for where code goes:

- **`core/`** holds reusable building blocks. It may import other `core` modules but **never** anything from `features/`.
- **`features/`** has one folder per business area, containing its module, controller, service, DTOs and helpers. A feature imports from `core`, and from other features only through their `index.ts`.
- Feature-specific pieces that plug into a core module stay in the feature. For example, the invitation email lives in `features/invitations/` and is registered with `MailModule.forFeature([InvitationMail])`.

These conventions, and the database ones below, are also written down for AI assistants in [`.claude/rules/`](../../.claude/rules/).

## Authentication

Authentication uses JWTs in **http-only cookies**, with **single-use refresh tokens**. It's built on [Passport](https://docs.nestjs.com/recipes/passport), so more login methods (OAuth, OIDC, SAML, API keys) can be added as extra strategies.

| Endpoint                 | Auth           | Description                                                       |
| ------------------------ | -------------- | ----------------------------------------------------------------- |
| `POST /api/auth/login`   | public         | `{ email, password }`. Sets the auth cookies and returns the user |
| `POST /api/auth/refresh` | refresh cookie | Rotates the refresh token and issues a new access token           |
| `POST /api/auth/logout`  | public         | Revokes the session and clears the cookies. Always returns 204    |
| `GET /api/auth/me`       | access cookie  | The current user                                                  |

**Cookies.** Both are `HttpOnly` and `SameSite=Strict`, and `Secure` in production.

| Cookie          | Lifetime | Path        | Contains                                           |
| --------------- | -------- | ----------- | -------------------------------------------------- |
| `access_token`  | 15 min   | `/api`      | Stateless JWT: user ID and superadmin flag         |
| `refresh_token` | 7 days   | `/api/auth` | JWT: user ID, token ID (`jti`), session ID (`fid`) |

The refresh cookie's narrow path means it is only ever sent to `/api/auth/*`.

**Refresh tokens are single use.** Each login starts a session. Redis stores the ID of the session's _current_ refresh token at `auth:session:{fid}`, with a TTL equal to the refresh lifetime, so idle sessions expire by themselves. On `/auth/refresh`, a Lua script checks and swaps that ID in one atomic step:

- The token is current: it's rotated, and new cookies are issued.
- The token was **already used**: it has leaked or been replayed, so the **whole session is revoked**. The newest token stops working too, and the user has to log in again.
- No session exists: the user logged out, or the session expired. Returns 401.

Redis runs with AOF persistence, so restarting it doesn't log everyone out.

> **Client note:** two refresh calls sent at the same moment with the same cookie (for example from two tabs) look like a replay and end the session. The client must make sure only one refresh request runs at a time. See the [client README](../client/README.md).

**Passport strategies** live in [`src/features/auth/strategies/`](src/features/auth/strategies/):

| Strategy      | Guard                       | Used for                                                          |
| ------------- | --------------------------- | ----------------------------------------------------------------- |
| `local`       | `LocalAuthGuard`            | Login. Validates the body, then checks the password (argon2id)    |
| `jwt`         | `JwtAuthGuard` (**global**) | Every route. Reads the `access_token` cookie into `req.user`      |
| `jwt-refresh` | `JwtRefreshGuard`           | `/auth/refresh`. Checks the refresh cookie's signature and expiry |

**In your code:**

- Every route requires a logged-in user by default. Use `@Public()` to opt a route or controller out.
- `@CurrentUser()` gives you `{ id, isSuperadmin }`.
- To add a login method, add a strategy plus a guard, and end the flow with `AuthService.startSession(user)` and `AuthCookiesService.set(res, tokens)`.
- `TokenService.revokeAll(userId)` logs a user out everywhere. Use it, for example, after a password change.

Login is safe against user enumeration: the error is always "Invalid email or password", and unknown emails still go through a password check so they take as long as real ones.

## Invitations

| Endpoint                        | Auth   | Description                                                                 |
| ------------------------------- | ------ | --------------------------------------------------------------------------- |
| `POST /api/invitations`         | user   | `{ email, name? }`. Creates the invitation and queues the email             |
| `GET /api/invitations?status=`  | user   | List, filtered by `pending`, `accepted`, `declined`, `revoked` or `expired` |
| `DELETE /api/invitations/:id`   | user   | Revoke an open invitation                                                   |
| `POST /api/invitations/verify`  | public | `{ token }`. Says who the invitation is for, for the accept page            |
| `POST /api/invitations/accept`  | public | `{ token, name, password }`. Creates the account and logs the user in       |
| `POST /api/invitations/decline` | public | `{ token }`. Turns the invitation down                                      |

- Any logged-in user can invite. There are no roles yet; the seeded user has `isSuperadmin`.
- Inviting an email that already has an account returns 409. A new invitation to the same email revokes the earlier open one.
- **The person accepting always chooses their own password** (at least 12 characters). The inviter never sets or sees it.
- Tokens are 256-bit random strings. Only a SHA-256 hash is stored. Tokens are sent in request bodies, never in API URLs, so they don't end up in access logs.
- Each invitation keeps an audit trail: `invitedBy`, `acceptedBy` (the user account it created), `declinedAt` and `revokedBy`, each with a timestamp. Accepted, declined and revoked are final and mutually exclusive (a DB check enforces it).
- When the invitee accepts or declines, the inviter gets a [notification](#notifications-and-realtime).
- The email links to `${APP_URL}/accept-invite?token=…`, which is a client page.

## Notifications and realtime

| Endpoint                           | Auth | Description                                         |
| ---------------------------------- | ---- | --------------------------------------------------- |
| `GET /api/notifications`           | user | The 20 most recent, plus the total unread count     |
| `POST /api/notifications/:id/read` | user | Mark one as read (idempotent)                       |
| `POST /api/notifications/read-all` | user | Mark all as read                                    |
| Socket.IO at `/api/realtime`       | user | Live push: `notification:new`, `notifications:read` |

Notifications are **stored first, pushed second**:

1. The notification row is inserted **in the same transaction** as the event (e.g. the accept). It exists exactly when the event committed.
2. **After commit**, it is pushed to the room `user:{recipientId}`, which every socket of that user joins. A failed push is only logged.
3. Clients re-read `GET /api/notifications` on every socket (re)connect, so a push missed while offline, during a reconnect or because of a crash between commit and push still shows up.

Concurrent accept / decline / revoke of the same invitation can't both win, on any instance: accept locks the row (`SELECT … FOR UPDATE`), and decline and revoke are single conditional `UPDATE … WHERE <still open>` statements. Only the winner writes a notification.

**Multiple instances or cluster workers.** Socket.IO uses `@socket.io/redis-adapter` (core/realtime): a broadcast on one instance goes through Redis pub/sub to the sockets on all the others. The transport is **websocket only** on both ends, so the load balancer needs no sticky sessions. It does have to pass WebSocket upgrades for `/api/realtime` (`proxy_set_header Upgrade` / `Connection` in nginx).

**Auth.** The handshake is authenticated with the access-token cookie (it's under `/api`). Access tokens are stateless, so the server closes a socket when its token expires. The client then reconnects, refreshing the session first if the server rejects the handshake.

## Email

Email is sent **in the background**. A request only puts a job on the BullMQ `mail` queue in Redis. A worker in the same process renders it and sends it over SMTP with [`@nestjs/mail`](https://docs.nestjs.com/application/mail). Failed sends are retried 5 times with exponential backoff, starting at 5 seconds, and the jobs survive restarts.

To add an email:

1. Write a mail class in the feature that sends it. Use the `html` tag: values you interpolate are HTML-escaped automatically.

   ```ts
   @Injectable()
   export class WelcomeMail implements Mailable<{ name: string }> {
     render({ name }: { name: string }): MailContent {
       return { subject: 'Welcome', html: html`<p>Hi ${name}</p>` };
     }
   }
   ```

2. Register it in the feature's module: `imports: [MailModule.forFeature([WelcomeMail])]`.
3. Queue it: `await mailService.enqueue(WelcomeMail, user.email, { name: user.name }, { reqId })`.

Job data is stored in Redis, so it must be JSON-serializable. Pass dates as ISO strings, not `Date` objects.

## Logging

Logs are structured JSON from [pino](https://getpino.io) via `nestjs-pino`. In development they're pretty-printed with `pino-pretty`. Nest's `Logger` works as usual and goes through pino. Pass an object first to add fields:

```ts
this.logger.log({ invitationId, userId }, 'Invitation accepted');
```

- **Request ID:** every log line written while handling a request has a `reqId`. It's taken from an incoming `X-Request-Id` header if one is present and valid; otherwise it's generated. It's always sent back in the `X-Request-Id` response header.
- **Background jobs:** queued emails carry the `reqId` of the request that created them, so the worker's "Mail sent" log links back to that request.
- **Redaction:** cookies, `Authorization` and `Set-Cookie` headers, and any `password` or `token` fields are replaced with `[redacted]`.
- Requests to `/api/health` aren't logged. Responses with status 4xx are logged at `warn`, and 5xx at `error`.

## Database

PostgreSQL 18 with [Drizzle ORM](https://orm.drizzle.team). Tables are defined in TypeScript in [`src/core/database/schema/`](src/core/database/schema/), one file per area, each exported from `index.ts`. Inject the client with `@InjectDb() private readonly db: Database`.

Conventions:

- **Primary keys are always UUIDv7**, generated by Postgres's `uuidv7()`. Use the `id()` helper from `schema/_columns.ts`, and never serial or integer IDs. Validate ID parameters with `z.uuid()` or `ParseUUIDPipe`.
- Spread `...timestamps` for `createdAt` and `updatedAt` (`timestamptz`).
- Write column names in camelCase in TypeScript. They're mapped to snake_case in SQL automatically.
- Emails are stored lowercased. Uniqueness is enforced on `lower(email)`.

To change the schema:

```bash
# edit src/core/database/schema/*.ts, then:
npm run db:generate -- --name=add_products   # writes drizzle/NNNN_add_products.sql (review it!)
npm run db:migrate                           # applies it
```

Commit the generated files under `drizzle/`, and never edit a migration that has already been applied. `npm run db:studio` opens a browser UI for the database.

## Validation and API docs

Request and response shapes are Zod schemas. They're defined in the shared library [`@quaxly/shared`](../../libs/shared/README.md), the API contract the client uses too. In the server they're wrapped with `nestjs-zod`'s `createZodDto`. The global `ZodValidationPipe` validates requests and returns 400 with details. `@ZodResponse({ type: Dto })` validates and strips responses, and documents them in OpenAPI.

```ts
// libs/shared/src/lib/products/products.schemas.ts — the contract
export const createProductRequestSchema = z.object({ name: z.string().min(1), sku: z.string() }).meta({ id: 'CreateProductRequest' });
export type CreateProductRequest = z.input<typeof createProductRequestSchema>;

// apps/server/src/features/products/products.dto.ts — Nest wrapper
export class CreateProductDto extends createZodDto(createProductRequestSchema) {}

// controller
@Post()
@ZodResponse({ status: 201, type: ProductDto })
create(@Body() body: CreateProductDto) { ... }
```

Anything that crosses the wire goes in `@quaxly/shared`. Server-only shapes, such as database rows or internal job data, stay in the server.

The OpenAPI document is generated from these schemas and shown with Scalar at `/api/docs`. A response that doesn't match its schema is logged as a server bug and returns 500.

## Testing

```bash
npx nx test server          # Jest unit tests (*.spec.ts next to the code)
npx nx lint server
```

The Redis- and database-backed flows (refresh rotation, replay detection, invitations) have been checked end to end against the Docker services, as in [Trying it out](#trying-it-out). They don't have automated integration tests yet.

## Docker and production

**Everything in Docker** (Postgres, Redis, Mailpit, migrations and the API):

```bash
# JWT secrets must be set in your shell or in a root .env file:
export JWT_ACCESS_SECRET=$(openssl rand -base64 48) JWT_REFRESH_SECRET=$(openssl rand -base64 48)
docker compose --profile app up --build
```

The `migrate` service applies migrations before the API starts. To seed inside Docker, run `npm run db:seed` from the host; it uses `DATABASE_URL` from `apps/server/.env`, which points at the same Postgres.

**Image only:** `npx nx docker-build server` builds `quaxly-server`. It's a multi-stage build that ends in a `node:24-alpine` runtime with production dependencies only, running as a non-root user.

**Running the production bundle directly:**

```bash
npx nx build server
node --env-file=apps/server/.env dist/apps/server/main.js
```

With `NODE_ENV=production`, cookies are `Secure` by default, so they only work over HTTPS. To test a production build over plain `http://localhost`, set `COOKIE_SECURE=false`.

**Production checklist:**

- Strong, unique `JWT_*` secrets. Changing them logs everyone out.
- `APP_URL` set to the real client URL; real `SMTP_URL` and `MAIL_FROM` values.
- Serve the client and the API from the **same site**, for example `app.example.com` with `/api` routed to this server by a reverse proxy. `SameSite=Strict` cookies aren't sent across sites.
- Redis with persistence and `maxmemory-policy noeviction`. BullMQ requires that policy, and it stops sessions being evicted.
- The reverse proxy must forward WebSocket upgrades on `/api/realtime`. No sticky sessions are needed when running several instances.
- Consider setting `OPENAPI_ENABLED=false`.

## Troubleshooting

| Symptom                                                 | Fix                                                                                                                          |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `Invalid environment variables: …` at startup           | A required variable is missing or invalid. Compare `apps/server/.env` with `.env.example`                                    |
| `ECONNREFUSED` on 5433 or 6380                          | The Docker services aren't running. Run `npm run docker:dev` and check `docker compose ps`                                   |
| Port already in use                                     | Change `POSTGRES_PORT`, `REDIS_PORT`, `MAILPIT_*_PORT` (Docker) or `PORT` (API), and update the matching URLs in `.env`      |
| No email in Mailpit                                     | Check the API logs for `Mail queued`, `Mail sent` or `Mail delivery failed`, and check that `SMTP_URL=smtp://localhost:1025` |
| 401 right after a refresh, or logged out unexpectedly   | A refresh token was used twice, possibly by two tabs refreshing at once. That revokes the session by design                  |
| Cookies not set when running a production build locally | `NODE_ENV=production` makes cookies `Secure`. Use HTTPS or set `COOKIE_SECURE=false`                                         |
| `relation "users" does not exist`                       | Run `npm run db:migrate`                                                                                                     |
