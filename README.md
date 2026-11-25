# Quaxly

Quaxly is an inventory and order management application. It is meant to help a business track stock across products, manage purchase and sales orders, and keep inventory levels in sync as orders move through their lifecycle.

The project is an [Nx](https://nx.dev) monorepo containing an Angular frontend and a NestJS backend that share code through workspace libraries.

> **Status:** early scaffolding. The workspace and both applications are set up; domain features, the database layer and the UI library are not wired in yet.

## Tech stack

| Area                     | Technology                                    |
| ------------------------ | --------------------------------------------- |
| Monorepo tooling         | Nx                                            |
| Frontend (`apps/client`) | Angular (latest), server-side rendering (SSR) |
| UI components            | spartan-ng _(planned)_                        |
| Backend (`apps/server`)  | NestJS                                        |
| Database                 | PostgreSQL _(planned)_                        |
| ORM                      | Drizzle ORM _(planned)_                       |
| Validation               | Zod _(planned)_                               |
| API documentation        | OpenAPI _(planned)_                           |
| Caching / queues         | Redis _(planned, added when needed)_          |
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
- PostgreSQL (once the database layer is added)

### Install

```bash
npm install
```

### Run in development

```bash
# Run both apps
npm start

# Or run them individually
npm run start:server   # NestJS API on http://localhost:3000/api
npm run start:client   # Angular app on http://localhost:4200
```

During development the client proxies requests under `/api` to the server on port 3000 (see `apps/client/proxy.conf.json`).

### Build, test and lint

```bash
npm run build   # build both apps into dist/apps/
npm test        # run unit tests
npm run lint    # lint both apps
```

You can also run Nx targets directly, for example `npx nx build client` or `npx nx affected -t test`.

### Run the production build

```bash
npm run build

# API
PORT=3000 node dist/apps/server/main.js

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
