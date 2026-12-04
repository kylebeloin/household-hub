---
description: "Backend layering, repositories, services, migrations, HTTP handling and config. Use when changing anything under backend/, adding an endpoint, a table or migration, or reading environment variables."
applyTo: "backend/**"
---

# Backend

Each rule is tagged **Established** (already true in the code) or **Adopt** (decided direction, not yet implemented; apply it when you touch that code).

## Layering

`app.ts` (HTTP) -> `services` -> `repositories` (interface) <- `PostgresRepository` (implementation). `server.ts` is the **composition root** and the only place that wires concrete classes together.

- **Established.** A service depends on a repository **interface** (`IHealthRepository`), never on `pg`. A Postgres repository takes `Pick<Pool, "query">` so tests can pass a stub.
- **Established.** Models are plain data interfaces (`IHealth`, `IHousehold`) with no behaviour.
- **Established.** Repositories take no constructor arguments; they read the connection from `DatabaseService` (`db/DatabaseService.ts`). Shutdown calls `DatabaseService.close()`.
- **Established.** Test doubles live next to the thing they replace as `{Name}.mock.ts` (`HealthRepository.mock.ts`, `AuthService.mock.ts`) and export `Mock{Name}`. `DatabaseService.mock.ts` swaps the connection. `*.mock.ts` is excluded from the build by `tsconfig.build.json`.
- Enforced: ESLint `no-restricted-imports` - models import no behaviour, repositories import no services, services import neither `pg`, `db` nor the HTTP layer. `I` prefix, named exports and no enums also apply here.
- **Adopt.** `createApp` should depend on a small interface (`IHealthChecker`), not the concrete `HealthService`.

## HTTP

- **Established.** JSON responses set `content-type`. Health returns 503 with a valid body when the database is down, and sets `cache-control: no-store`.
- **Adopt.** Wrap async handlers in `try/catch` and answer 500 with a generic JSON error. An exception in an async `createServer` callback otherwise leaves the request hanging.
- **Adopt.** Parse `req.url` with `new URL`, so query strings do not break routing. Answer 405 with `Allow` for a known path with the wrong method. Add `cache-control` and `x-content-type-options: nosniff` to every response.
- **Adopt.** Adopt a router (Fastify, Hono or Express) when a second route is added, rather than extending the `if` chain.
- **Adopt.** Validate request input at the boundary with a schema (zod), as the frontend does for responses. Never trust `req` bodies or params.

## Config

- **Established.** `PORT` is validated at startup; the pool has connection and query timeouts; the pool swallows idle-client errors so connection details are not leaked or crash the process.
- **Adopt.** Read and validate all environment variables in one `config.ts`, and fail fast on a missing `DATABASE_URL`. Name magic values (advisory lock id, timeouts, default port) as constants.

## Database and migrations

- **Established.** Migrations run in one transaction under an advisory lock, are recorded in `schema_migrations`, and refuse a version whose name changed. Migration SQL is static; use parameters (`$1`) for any value.
- **Adopt.** Guard `ROLLBACK` so it cannot mask the original error. Load migrations from a directory instead of a hand-edited array. Give tables `created_at`/`updated_at`.
- **Adopt.** `migrate-cli.ts` must log the failure reason (message only, never connection strings). A bare "Migration failed" is not debuggable.

## Other

- **Adopt.** Services log the cause of a failure they convert into an error result instead of swallowing it.
- The calendar import port (`calendar/import-port.ts`) and `IHousehold` are forward design with no implementation. Do not build on them until a feature needs them.
- Tests run inside the container: `docker compose exec api npm test` (they include a PostgreSQL smoke test).
