# Household Hub - agent guide

A local POC for a shared household calendar and planner: React 19 + Vite frontend, Node + PostgreSQL backend, run with Docker Compose. See [README.md](README.md) and [erd.md](erd.md).

## Layout

- `frontend/src`: `models`, `services`, `contexts`, `view-models`, `components` (by domain), `pages`, `utils`
- `backend/src`: `app.ts` (HTTP), `controllers`, `services`, `repositories`, `models`, `db` (pool, migrations), `container` (composition root), `server.ts` (starts it)
- `eslint.config.mjs` at the root lints both packages

## Commands

- Start / stop: `npm run dev` / `npm run dev:down`
- Dev data: `npm run seed` (`-- --reset` to replace it); sign in as `alex@household.test` / `household-hub-seed`
- Lint: `npm run lint` (repo root)
- Format: `npm run format` writes, `npm run format:check` verifies (repo root)
- Type-check: `npx tsc -b` in `frontend`; `npx tsc --noEmit -p .` in `backend`
- Backend tests (in the container): `docker compose exec api npm test`
- Frontend tests (Jest): `npm test` in `frontend`; tests are `{module}.test.ts`, colocated with the module
- End-to-end tests (Playwright, `e2e/tests/*.spec.ts`): `npm run test:e2e` (repo root) against the running, seeded dev stack; type-check with `npx tsc --noEmit -p .` in `e2e`
- After changing dependencies, restart the container: `docker compose restart frontend` (or `api`)

## Rules that apply to everything

1. Interfaces are prefixed `I`; named exports only (barrels re-export by name); no `enum`.
2. Validate every API response with a zod schema (`satisfies z.ZodType<IFoo>`).
3. Load async data with a promise, `use()`, `Suspense` and the `ErrorBoundary`, not state flags.
4. Layers depend downward only; lint enforces it.
5. Every `pages/` level has `Layout.tsx` and `routes.ts`.
6. Read the environment through `EnvironmentService` (frontend) or `readConfig()` (backend).
7. Pin dependencies exactly. Re-read a file before editing it.
8. Run `npm run format`, `npm run lint` and the type-check before finishing.

## Detailed guidance

Topic guides live in [.github/instructions](.github/instructions) and load automatically for matching files: `conventions`, `frontend-architecture`, `data-fetching`, `components`, `pages-routing`, `backend`, `tooling`.

To add a practice learned from recent work, use the `capture-patterns` skill.
