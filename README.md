# Quaxly

Quaxly is an inventory and order management application. It is meant to help a business track stock across products, manage purchase and sales orders, and keep inventory levels in sync as orders move through their lifecycle.

The project is an [Nx](https://nx.dev) monorepo containing an Angular frontend and a NestJS backend that share code through workspace libraries.

> **Status:** early scaffolding. The workspace, both applications and the server foundation (config, validation, API docs, database, Docker) are set up; domain features and the UI library are not wired in yet.

## Tech stack

| Area                     | Technology                                    |
| ------------------------ | --------------------------------------------- |
| Monorepo tooling         | Nx                                            |
| Frontend (`apps/client`) | Angular (latest), server-side rendering (SSR) |
| UI components            | spartan-ng _(planned)_                        |
| Backend (`apps/server`)  | NestJS                                        |
| Database                 | PostgreSQL 18                                 |
| ORM                      | Drizzle ORM + drizzle-kit                     |
| Validation               | Zod + nestjs-zod                              |
| API documentation        | OpenAPI (@nestjs/swagger) + Scalar            |
| Caching / queues         | Redis _(planned, added when needed)_          |
| Configuration            | @nestjs/config, validated with Zod            |
| Containers               | Docker, Docker Compose                        |
| Testing                  | Vitest (client), Jest (server)                |
| Language                 | TypeScript                                    |

## Repository structure

```
quaxly/
├── apps/
│   ├── client/     # Angular application with SSR (Express server in src/server.ts)
│   └── server/     # NestJS API, served under the /api prefix
├── libs/           # Shared libraries (types, schemas, utilities) used by both apps (planned)
├── nx.json         # Nx workspace configuration
├── tsconfig.base.json  # Shared TypeScript config and import path aliases
└── package.json
```

The shared library under `libs/` will hold code both apps need, such as domain types, Zod schemas and DTOs, so the API contract is defined once and used on both sides.

## Getting started

### Prerequisites

- Node.js 24 or newer
- npm 11 or newer
- Docker (for the local PostgreSQL database), or your own PostgreSQL 18

### Install

```bash
npm install
```

### Configure the server

```bash
cp apps/server/.env.example apps/server/.env
```

Every variable is validated at startup by `apps/server/src/config/env.schema.ts`; the server refuses to start with a readable error if something is missing or invalid. Read config in code through `AppConfigService` (`config.get('DATABASE_URL')` is fully typed).

### Start the database

```bash
docker compose up -d    # PostgreSQL on localhost:5433 (user/password/db: quaxly)
npm run db:migrate      # apply SQL migrations from apps/server/drizzle/
```

### Run in development

```bash
# Run both apps
npm start

# Or run them individually
npm run start:server   # NestJS API on http://localhost:3000/api
npm run start:client   # Angular app on http://localhost:4200
```

API docs (generated from the Zod DTOs) are served while `OPENAPI_ENABLED=true`:

- Scalar UI: http://localhost:3000/api/docs
- OpenAPI JSON: http://localhost:3000/api/openapi.json
- Health check: http://localhost:3000/api/health

During development the client proxies requests under `/api` to the server on port 3000 (see `apps/client/proxy.conf.json`).

### Build, test and lint

```bash
npm run build   # build both apps into dist/apps/
npm test        # run unit tests
npm run lint    # lint both apps
```

You can also run Nx targets directly, for example `npx nx build client` or `npx nx affected -t test`.

### Database workflow (Drizzle)

Tables live in `apps/server/src/database/schema/` (export each file from `index.ts`). Inject the client with `@InjectDb() private readonly db: Database`.

```bash
npm run db:generate   # diff the TS schema and write a new SQL migration to apps/server/drizzle/
npm run db:migrate    # apply pending migrations
npm run db:studio     # browse the database in Drizzle Studio
```

Commit the generated migration files.

### Validation and API docs (Zod)

Define a Zod schema, wrap it with `createZodDto`, and use it as a parameter type. The global `ZodValidationPipe` validates requests, and `@ZodResponse({ type: Dto })` validates responses and documents them in OpenAPI:

```ts
const createProductSchema = z.object({ name: z.string().min(1), sku: z.string() });
export class CreateProductDto extends createZodDto(createProductSchema) {}

@Post()
@ZodResponse({ type: ProductDto })
create(@Body() body: CreateProductDto) { ... }
```

### Run with Docker

```bash
docker compose --profile app up --build   # Postgres + migrations + API on :3000
npx nx docker-build server                 # build the server image only (quaxly-server)
```

### Run the production build

```bash
npm run build

# API (needs DATABASE_URL; see apps/server/.env.example)
DATABASE_URL=postgres://quaxly:quaxly@localhost:5433/quaxly PORT=3000 node dist/apps/server/main.js

# Client (SSR server)
PORT=4000 node dist/apps/client/server/server.mjs
```

The SSR server only answers requests whose `Host` header is on its allow list, which protects against server-side request forgery. `localhost` is allowed by default; add your production domains to `allowedHosts` in `apps/client/project.json` or set the `NG_ALLOWED_HOSTS` environment variable (comma-separated).

## Useful Nx commands

```bash
npx nx graph                    # visualize the project graph
npx nx show project client      # list a project's targets
npx nx g @nx/js:library ...     # generate a new library
```

## License

MIT
