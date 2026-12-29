# Household Hub - agent guide

A local POC for a shared household calendar and planner: React 19 + Vite frontend, Node + PostgreSQL backend, run with Docker Compose. See [README.md](README.md) and [erd.md](erd.md).

## Layout

- `frontend/src`: `models`, `services`, `contexts`, `view-models`, `components` (by domain), `pages`, `utils`
- `backend/src`: `app.ts` (HTTP), `controllers`, `services`, `repositories`, `models`, `db` (pool, migrations), `container` (composition root), `server.ts` (starts it)
- `eslint.config.mjs` at the root lints both packages

## Commands

- Start / stop: `npm run dev` / `npm run dev:down`
- Dev data: `npm run seed` (`-- --reset` to replace it, `-- --if-missing` to skip when present); sign in as `alex@household.test` / `household-hub-seed`
- Lint: `npm run lint` (repo root)
- Format: `npm run format` writes, `npm run format:check` verifies (repo root)
- Type-check: `npm run typecheck` (repo root; each package's own `tsc`)
- Format, lint and type-check together: `npm run check` (repo root)
- Backend tests (in the container): `npm run test:api` (repo root)
- Frontend tests (Jest): `npm run test:web` (repo root, arguments pass through); tests are `{module}.test.ts`, colocated with the module
- End-to-end tests (Playwright, `e2e/tests/*.spec.ts`): `npm run test:e2e` (repo root); it starts or refreshes the stack, seeds it if needed, then passes arguments to `playwright test`. `npm run test:e2e:todos` runs only the to-do list spec the same way, and `npm run test:e2e:groceries` the grocery item spec, and `npm run test:e2e:themes` the theme switching spec
- Theme screenshots: `npm run test:e2e:visual` compares every main page in each theme and scheme against baselines, with a mocked API and no stack; add `-- --update-snapshots` after an intended visual change
- Loading tests: `npm run test:e2e:loading` runs the route, calendar agenda, and grocery loading specs
- Offline tests: `npm run test:web:offline` runs the focused Jest suites; `npm run test:e2e:offline` runs the calendar cache and production offline launch specs
- Production: `npm run prod:deploy` (backup, then rebuild, migrate, start), `npm run prod:backup`, `npm run prod:restore -- <file>`
- Inspect a Playwright trace: `npm run test:e2e:trace -- <trace.zip>` or **Household Hub: View e2e trace**
- All tests: `npm test` (repo root). VS Code tasks and launch configurations named `Household Hub: …` wrap these
- After changing dependencies, or if the app serves stale modules, restart the container: `npm run dev:restart -- frontend` (or `api`)

## Rules that apply to everything

1. Interfaces are prefixed `I`; named exports only (barrels re-export by name); no `enum`.
2. Validate every API response with a zod schema (`satisfies z.ZodType<IFoo>`).
3. Load async data with a promise, `use()`, `Suspense` and the `ErrorBoundary`, not state flags.
4. Layers depend downward only; lint enforces it.
5. Every `pages/` level has `Layout.tsx` and `routes.ts`.
6. Read the environment through `EnvironmentService` (frontend) or `readConfig()` (backend).
7. Pin dependencies exactly. Re-read a file before editing it.
8. Run `npm run format`, then `npm run check`, before finishing.
9. Before finishing, review the commands and scratch code you ran. Codify any command that was chained, needed non-default flags, ran inside a container or took several tries: make it a root `npm run` script (with `scripts/*.mjs` if it has steps) and a `Household Hub: …` task, or propose one. Move a throwaway test or probe that caught or confirmed a bug into the real test suite instead of deleting it.

## Detailed guidance

Topic guides live in [.github/instructions](.github/instructions) and load automatically for matching files: `conventions`, `frontend-architecture`, `data-fetching`, `components`, `pages-routing`, `backend`, `tooling`.

The [pages-routing guide](.github/instructions/pages-routing.instructions.md) also covers the route outlet and service worker build and navigation.

To add a practice learned from recent work, use the `capture-patterns` skill.
