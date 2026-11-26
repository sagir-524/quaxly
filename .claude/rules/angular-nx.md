# Angular tooling in this Nx workspace

The `angular-developer` skill and the Angular CLI MCP server are written for standalone Angular CLI projects. This is an Nx workspace with no `angular.json`. Use them for Angular **code guidance** (APIs, patterns, best practices). For **tooling** (scaffolding, running tasks, project config), Nx wins.

- **Never run `ng`.** Map Angular CLI commands to Nx (prefix with `npx`):
  - `ng build` / `ng test` / `ng serve` / `ng lint` → `npx nx build <project>` (likewise `test`, `serve`, `lint`). After generating code, verify with `npx nx build <project>`.
  - `ng new` → don't. New apps and libs go through the `nx-generate` skill (`@nx/angular:application`, `@nx/angular:library`).
  - `ng g c|d|p` → `npx nx g @nx/angular:component|directive|pipe`.
  - `ng g s|g|…` (no `@nx/angular` equivalent) → `npx nx g @schematics/angular:service|guard|…`.
  - `ng generate @angular/core:<migration>` → `npx nx g @angular/core:<migration>`.
  - `ng add <pkg>` → `npm install <pkg>`, then run the package's init generator with `npx nx g <pkg>:init` (or `ng-add`) if it has one.
- **Project config lives in `<project>/project.json`**, not `angular.json`. Read it there when a skill reference says `angular.json`.
- **Angular CLI MCP (`angular-cli`):** use only `search_documentation`, `get_best_practices` and `ai_tutor`. Its workspace tools (`list_projects`, `run_target`, `devserver_*`, `onpush_zoneless_migration`) fail here; use the Nx MCP / `nx-workspace` skill for projects and targets.
