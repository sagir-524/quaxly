# Quaxly web app (`apps/client`)

The Angular frontend of Quaxly, with server-side rendering (SSR) and hydration.

> **Status:** scaffolding. The app shell, SSR and the dev proxy to the API are set up; there are no screens yet. Login and the invitation accept page are the next pieces to build (see [What the API expects from the client](#what-the-api-expects-from-the-client)).

## Quick start

The client needs the API running. Set up the server first by following the [server README](../server/README.md#quick-start), which covers the `.env` file, the Docker services, migrations and the seed. Then, from the **repository root**:

```bash
npm run start:client     # = nx serve client
```

Open http://localhost:4200. The client's `serve` target depends on `server:serve`, so this **also starts the API** on port 3000. `npm start` runs both too.

## Commands

Run these from the repository root.

| Command                      | What it does                                                      |
| ---------------------------- | ----------------------------------------------------------------- |
| `npx nx serve client`        | Dev server with live reload on :4200 (also starts the API)        |
| `npx nx build client`        | Production build in `dist/apps/client` (`browser/` and `server/`) |
| `npx nx test client`         | Unit tests (Vitest via `@angular/build:unit-test`)                |
| `npx nx lint client`         | ESLint (angular-eslint)                                           |
| `npx nx serve-static client` | Serve the built browser bundle as a static SPA (no SSR)           |

## Project structure

```
apps/client/
├── proxy.conf.json        # dev proxy: /api → http://localhost:3000
├── public/                # static assets copied as-is
└── src/
    ├── main.ts            # browser entry
    ├── main.server.ts     # SSR entry
    ├── server.ts          # Express server that renders the app (production SSR)
    ├── styles.css
    └── app/
        ├── app.ts / app.html / app.css
        ├── app.config.ts          # providers (router, hydration)
        ├── app.config.server.ts   # extra providers for SSR
        ├── app.routes.ts          # client routes
        └── app.routes.server.ts   # per-route render mode (prerender / server / client)
```

## Shared types: `@quaxly/shared`

Request and response types, and the Zod schemas behind them, come from the shared library, so the client always matches what the server validates:

```ts
import type { User, LoginRequest, Invitation } from '@quaxly/shared';

this.http.post<User>('/api/auth/login', body satisfies LoginRequest);
```

- Prefer **`import type`**, which costs nothing in the bundle.
- Importing a schema at runtime (for example `acceptInvitationRequestSchema.safeParse(form)`, to validate a form with exactly the server's rules) adds Zod to the bundle, about +77 kB gzipped. Do that only in lazy-loaded routes. Details are in the [shared README](../../libs/shared/README.md#bundle-size-prefer-import-type-in-the-client).
- Constants like `PASSWORD_MIN_LENGTH` are tiny and fine to import anywhere.

## Talking to the API

**Always call the API with relative URLs under `/api`**, for example `this.http.post('/api/auth/login', body)`. `HttpClient` isn't provided yet; add `provideHttpClient(withFetch(), withInterceptors([...]))` to `app.config.ts` when you build the first screen.

- **Development:** the Angular dev server forwards `/api/*` to `http://localhost:3000` (see [`proxy.conf.json`](proxy.conf.json)).
- **Production:** put a reverse proxy in front that routes `/api` to the API and everything else to the SSR server, all on the **same site**.

That matters because authentication uses **http-only cookies with `SameSite=Strict`**:

- JavaScript can't read the tokens, and doesn't need to. The browser attaches the cookies automatically on same-origin requests, so there's no `Authorization` header to manage and no `withCredentials` while the API is on the same origin.
- The cookies aren't sent if the API is on a different site. Keep the client and API on one site.
- During SSR, the server's own HTTP calls don't carry the user's cookies. Render authenticated pages on the client, or forward the cookie explicitly if you ever need SSR for them.

API reference: http://localhost:3000/api/docs while the server is running.

## What the API expects from the client

Full details are in the [server README](../server/README.md#authentication).

**Session handling**

- `POST /api/auth/login` with `{ email, password }` sets the cookies and returns the user. Use `GET /api/auth/me` on startup to find out whether someone is logged in.
- The access token lasts 15 minutes. When a request returns **401**, call `POST /api/auth/refresh` **once** and retry the original request. If the refresh also returns 401, send the user to the login page.
- **Only one refresh at a time.** Refresh tokens are single use. If two requests refresh at the same moment with the same cookie, the second looks like a stolen token and the whole session is revoked. Share one in-flight refresh between all callers, for example with an HTTP interceptor that holds a single shared refresh observable. Ideally coordinate across tabs too, for example with a `BroadcastChannel` or the Web Locks API.
- To log out, call `POST /api/auth/logout`. It always succeeds.

**Accept-invite page.** Invitation emails link to **`/accept-invite?token=…`**; the base URL is the server's `APP_URL`, `http://localhost:4200` in development. The page should:

1. Read `token` from the query string, then call `POST /api/invitations/verify` with `{ token }`. A 200 returns `{ email, name, invitedBy, expiresAt }` to show on the page; a 404 means the link is invalid, used or expired.
2. Ask for a name and a password of at least 12 characters, with a confirmation field.
3. Submit `POST /api/invitations/accept` with `{ token, name, password }` (the `AcceptInvitationRequest` type; validate with `acceptInvitationRequestSchema`). On 200 the user is logged in (cookies are set), so redirect into the app. A 404 means the invitation is no longer valid; a 409 means the account already exists.

Mark this route to render on the client, not prerendered, in `app.routes.server.ts`: it depends on the query string and calls the API.

## SSR notes

- `app.routes.server.ts` currently prerenders every route (`**` → `RenderMode.Prerender`). Use `RenderMode.Client` or `RenderMode.Server` for dynamic or authenticated pages.
- In production the SSR server only answers requests whose `Host` header is on its allow list, which protects against server-side request forgery. `localhost` is allowed by default. Add your domains to `security.allowedHosts` in [`project.json`](project.json), or set `NG_ALLOWED_HOSTS` (comma-separated).
- Browser-only APIs (`window`, `localStorage`, `BroadcastChannel`) aren't available during SSR. Guard them with `isPlatformBrowser` or `afterNextRender`.

## Production build

```bash
npx nx build client
PORT=4000 node dist/apps/client/server/server.mjs
```

`dist/apps/client/browser/` holds the static assets, and `dist/apps/client/server/` holds the SSR server. Serve it behind the same reverse proxy as the API, as described in [Talking to the API](#talking-to-the-api).
