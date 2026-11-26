# Quaxly web app (`apps/client`)

The Angular frontend of Quaxly, with server-side rendering (SSR) and hydration.

> **Status:** UI only. Both layouts and the login, forgot-password and accept-invite pages exist, but **auth is stubbed**: nothing calls the API yet. `AuthService` signs in a mock user, and `NotificationService` returns a fixed unread count. Wiring them up is the next step (see [What the API expects from the client](#what-the-api-expects-from-the-client)).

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
    ├── main.ts / main.server.ts / server.ts   # browser entry, SSR entry, Express SSR server
    ├── styles.css                             # Tailwind + theme tokens
    └── app/
        ├── app.ts                 # root component: just <router-outlet />
        ├── app.config.ts          # providers (router with input binding, hydration, spartan, theme)
        ├── app.routes.ts          # client routes (both layouts lazy-loaded)
        ├── app.routes.server.ts   # render mode: everything renders on the client
        ├── core/
        │   ├── services/          # AuthService (STUB), NotificationService (STUB), ThemeService
        │   └── utils/             # safeReturnUrl
        ├── layout/
        │   ├── auth-layout/       # centred logo + page card + footer
        │   └── app-shell/         # the shell itself
        │       └── components/    # app-header, app-sidebar, breadcrumbs, notification-bell, user-menu
        ├── shared/components/     # logo (<app-logo variant="full|mark">), theme-toggle
        └── features/
            ├── auth/              # login, forgot-password (placeholder), accept-invite
            └── dashboard/         # placeholder landing page
```

UI components come from the spartan Helm library in [`libs/ui`](../../libs/ui), imported as `@spartan-ng/helm/<component>`. Add more with `npx nx g @spartan-ng/cli:ui --name=<component>`.

## Layouts and routing

There are two layouts, both lazy-loaded so a page only downloads the one it uses:

- **AuthLayout** (`/login`, `/forgot-password`, `/accept-invite`) centres the logo, the page and a small copyright footer. Each page renders its own `hlmCard`, so it sets its own title and actions.
- **AppShell** (everything else, e.g. `/dashboard`) has a collapsible sidebar and a sticky header. The hamburger collapses the sidebar to an icon rail on desktop and opens it as a sheet on mobile; the state is remembered in the `sidebar_state` cookie. The header holds the breadcrumb, theme toggle, notification bell and user menu. There's no footer.

To add a page to the shell, add a child route under `AppShell` in `app.routes.ts` with `title` and `data: { breadcrumb: 'Label' }`. If it's a top-level page, also add it to `NAV_ITEMS` in `layout/app-shell/components/app-sidebar/app-sidebar.ts` and register its icon there.

Forms use **Signal Forms** (`@angular/forms/signals`) with spartan's `hlmField`. Errors show after a field is touched or the form is submitted. Query params such as `?token=` and `?returnUrl=` arrive as component inputs (`withComponentInputBinding`).

**No guards yet.** Once the API is wired up, add a `guestGuard` to the auth routes (except accept-invite, which must work even when someone is signed in) and an `authGuard` to the shell. Look for `TODO(api)` comments to find every place that needs the API.

## Shared types: `@quaxly/shared`

Request and response types, and the Zod schemas behind them, come from the shared library, so the client always matches what the server validates:

```ts
import type { User, LoginRequest, Invitation } from '@quaxly/shared';

this.http.post<User>('/api/auth/login', body satisfies LoginRequest);
```

- Prefer **`import type`**, which costs nothing in the bundle.
- Importing a schema at runtime (for example `acceptInvitationRequestSchema.safeParse(form)`, to validate a form with exactly the server's rules) adds Zod to the bundle, about +77 kB gzipped. Do that only in lazy-loaded routes. Details are in the [shared README](../../libs/shared/README.md#bundle-size-prefer-import-type-in-the-client).
- Import constants like `PASSWORD_MIN_LENGTH` from **`@quaxly/shared/constants`**, not `@quaxly/shared`. A value import from the main entry pulls in all of Zod (about +430 kB raw, even for one number), because the schema files run code when they load.

## Talking to the API

**Always call the API with relative URLs under `/api`**, for example `this.http.post('/api/auth/login', body)`. `HttpClient` isn't provided yet; add `provideHttpClient(withFetch(), withInterceptors([...]))` to `app.config.ts` when you replace the auth stubs.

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

The route already renders on the client (see `app.routes.server.ts`), which it needs because it depends on the query string and calls the API.

## SSR notes

- `app.routes.server.ts` renders every route on the client (`**` → `RenderMode.Client`), because the pages depend on the signed-in user and the query string. A public page could switch to `RenderMode.Prerender` later.
- In production the SSR server only answers requests whose `Host` header is on its allow list, which protects against server-side request forgery. `localhost` is allowed by default. Add your domains to `security.allowedHosts` in [`project.json`](project.json), or set `NG_ALLOWED_HOSTS` (comma-separated).
- Browser-only APIs (`window`, `localStorage`, `BroadcastChannel`) aren't available during SSR. Guard them with `isPlatformBrowser` or `afterNextRender`.

## Production build

```bash
npx nx build client
PORT=4000 node dist/apps/client/server/server.mjs
```

`dist/apps/client/browser/` holds the static assets, and `dist/apps/client/server/` holds the SSR server. Serve it behind the same reverse proxy as the API, as described in [Talking to the API](#talking-to-the-api).
