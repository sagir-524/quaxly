---
paths:
  - 'apps/server/src/**'
---

# Server folder structure

- `src/core/` — reusable infrastructure with no business logic: `config`, `database`, `redis`, `queue`, `mail`, `logging`, `crypto`. Modules here may import other `core` modules but **never** anything from `src/features/`.
- `src/features/` — business features (`auth`, `invitations`, `health`, …), one folder per feature with its module, controller, service, DTOs and feature-specific helpers. Features import from `core` and, through a feature's `index.ts` barrel, from other features.
- `src/app/` — the root `AppModule` and app-wide wiring (global pipes, interceptors, filters).
- Feature-specific pieces that plug into a core module stay in the feature, e.g. mail classes live next to the feature and are registered with `MailModule.forFeature([...])`.
- Auth uses Passport: new login methods are new strategies in `features/auth/strategies/` that end in `AuthService.startSession()`. Routes are protected by default; opt out with `@Public()`.
