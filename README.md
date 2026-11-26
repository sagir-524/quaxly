# Quaxly

Quaxly is an inventory and order management application. It is meant to help a business track stock across products, manage purchase and sales orders, and keep inventory levels in sync as orders move through their lifecycle.

It's an internal tool: there is no public sign-up, and users join by email invitation.

The project is an [Nx](https://nx.dev) monorepo containing an Angular frontend and a NestJS backend.

> **Status:** early development. Done so far: the workspace, the server foundation (config, validation, API docs, database, Redis, Docker), authentication (login, refresh, logout) and invitations. Domain features and the client UI are not built yet.

## Apps

| App                          | What it is                                  | Docs                                       |
| ---------------------------- | ------------------------------------------- | ------------------------------------------ |
| [`apps/server`](apps/server) | NestJS API under `/api` (PostgreSQL, Redis) | **[Server README](apps/server/README.md)** |
| [`apps/client`](apps/client) | Angular web app with SSR                    | **[Client README](apps/client/README.md)** |

Each app's README covers its setup, configuration, architecture and conventions in detail. This file covers the workspace as a whole.

## Tech stack

| Area             | Technology                                                     |
| ---------------- | -------------------------------------------------------------- |
| Monorepo tooling | Nx                                                             |
| Frontend         | Angular (latest), SSR; spartan-ng UI components _(planned)_    |
| Backend          | NestJS, Passport (JWT in http-only cookies)                    |
| Database         | PostgreSQL 18, Drizzle ORM + drizzle-kit (UUIDv7 primary keys) |
| Cache / queues   | Redis 8, BullMQ                                                |
| Email            | @nestjs/mail (SMTP); Mailpit in development                    |
| Validation       | Zod + nestjs-zod; Zod-validated environment config             |
| API docs         | OpenAPI (@nestjs/swagger) + Scalar                             |
| Logging          | pino (nestjs-pino), structured logs with request IDs           |
| Containers       | Docker, Docker Compose                                         |
| Testing          | Vitest (client), Jest (server)                                 |
| Language         | TypeScript                                                     |

## Repository structure

```
quaxly/
├── apps/
│   ├── client/            # Angular app with SSR          → apps/client/README.md
│   └── server/            # NestJS API                    → apps/server/README.md
├── libs/                  # shared libraries (planned)
├── .claude/rules/         # coding conventions for AI assistants (DB, server structure)
├── docker-compose.yml     # Postgres, Redis, Mailpit (+ full stack with --profile app)
├── nx.json                # Nx workspace configuration
├── tsconfig.base.json     # shared TypeScript config and path aliases
└── package.json           # all dependencies + workspace scripts
```

`libs/` will hold code both apps need, such as domain types and Zod schemas, so the API contract is defined once and used on both sides.

## Quick start

Prerequisites: **Node.js 24+**, **npm 11+** and **Docker**.

```bash
npm install
cp apps/server/.env.example apps/server/.env
# Edit apps/server/.env: set JWT_ACCESS_SECRET and JWT_REFRESH_SECRET
# (two different values from `openssl rand -base64 48`) and SEED_SUPERADMIN_PASSWORD.

npm run docker:dev   # Postgres, Redis, Mailpit
npm run db:migrate   # create tables
npm run db:seed      # create the superadmin
npm start            # API + client with live reload
```

| What                | URL                            |
| ------------------- | ------------------------------ |
| Web app             | http://localhost:4200          |
| API                 | http://localhost:3000/api      |
| API docs            | http://localhost:3000/api/docs |
| Mailpit (dev inbox) | http://localhost:8025          |

Log in with `SEED_SUPERADMIN_EMAIL` (default `admin@quaxly.local`) and `SEED_SUPERADMIN_PASSWORD`. See the [server README](apps/server/README.md#trying-it-out) for a walkthrough of logging in and inviting a user.

## Workspace commands

| Command                | What it does                             |
| ---------------------- | ---------------------------------------- |
| `npm start`            | Run the API and client in development    |
| `npm run start:server` | API only                                 |
| `npm run start:client` | Client (also starts the API)             |
| `npm run build`        | Build both apps into `dist/apps/`        |
| `npm test`             | Unit tests for both apps                 |
| `npm run lint`         | Lint both apps                           |
| `npm run docker:dev`   | Start Postgres, Redis and Mailpit        |
| `npm run db:generate`  | Generate a migration from schema changes |
| `npm run db:migrate`   | Apply migrations                         |
| `npm run db:seed`      | Create the superadmin (idempotent)       |
| `npm run db:studio`    | Browse the database                      |

Use Nx directly for anything else:

```bash
npx nx affected -t lint test build   # only what your changes touch
npx nx show project server           # list a project's targets
npx nx graph                         # visualize the project graph
```

## Docker

`docker compose up -d` (the same as `npm run docker:dev`) starts only the development services. `docker compose --profile app up --build` also builds and runs the API with migrations; it needs the JWT secrets set in your environment. Details are in the [server README](apps/server/README.md#docker-and-production).

## License

MIT
