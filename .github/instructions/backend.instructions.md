---
description: "Backend layering, controllers, request context, repositories, services, migrations, development seed data, error handling and config. Use when changing anything under backend/, adding an endpoint, a table or migration, changing the seed, handling errors or try/catch, or reading environment variables."
applyTo: "backend/**"
---

# Backend

Each rule is tagged **Established** (already true in the code) or **Adopt** (decided direction, not yet implemented; apply it when you touch that code).

## Layering

`controllers` (HTTP) -> `services` -> `repositories` (interface) <- `PostgresRepository` (implementation). `container/composition.ts` is the **composition root** and the only place that wires concrete classes together; `server.ts` only starts it.

- **Established.** A service depends on a repository **interface** (`IHealthRepository`), never on `pg`. A Postgres repository reads the connection from `Database` and takes no constructor arguments.
- **Established.** Models are plain data interfaces (`IHousehold`) with no behaviour.
- **Established.** Shutdown calls `container.dispose()` then `Database.close()`.
- Enforced: ESLint `no-restricted-imports` - models import no behaviour, repositories import no services or HTTP layer, services import none of `pg`, `db`, `http`, `middleware`, `controllers` or `container`.

## Folder shape

- **Established.** Every layer (`controllers`, `models`, `repositories`, `services`) has one folder per feature with an `index.ts` barrel. Classes and interfaces get one PascalCase file each (`AuthService.ts`, `IUserRepository.ts`); function-only modules are camelCase (`passwordHashing.ts`). A controller folder adds `types.ts` and `schemas.ts` when it needs them.
- Barrels re-export by name; see [conventions](conventions.instructions.md).

## Controllers and HTTP

- **Established.** A controller is a class decorated with `@Controller(prefix)` and `@Get`/`@Post`/`@Put`/`@Patch`/`@Delete`. Middleware is passed as an array or `(controller) => [...]` to reach injected dependencies. The handler returns the body; returning `undefined` answers 204, and `{ status }` sets another success status.
- **Established.** Authentication is declared with `@Protected()` (signed-in user) and `@Admin()` (signed-in admin, implies `@Protected()`), on a route or on the whole controller; `loadControllers` adds `requireAuth`/`requireAdmin` ahead of the route's own middleware. Controllers do not build auth middleware themselves.
- **Established.** Controllers are built in `composition.ts` and listed under `Tokens.controllers`; `loadControllers` mounts them and answers 405 with `Allow` for a known path with another method.
- **Established.** Request input is validated at the boundary by route middleware: `validateBody(schema)`, `validateParams(schema)` and `validateQuery(schema)` answer 400 on a mismatch, and the handler reads `RequestContext.current.validatedBody<T>()`, `validatedParams<T>()` or `validatedQuery<T>()`. Routes with a single `:id` use the shared `idParamsSchema` (`IdParams`); other parameter shapes go in the controller folder's `schemas.ts`, built from `uuidParam`. Enforced: ESLint bans `request.params`, `request.query` and `request.body` in controllers.
- **Established.** Handlers and middleware throw an `HttpError` subclass (`HttpNotFound`, ...). Only `errorHandler` turns it into a response, and anything unrecognised becomes a 500 with no detail. Every response carries `cache-control: no-store` and `x-content-type-options: nosniff`.
- **Established.** Health returns 503 with a valid body when the database is down.

## Request context

- **Established.** Per-request state (user, validated body, expected household, abort signal) is read and written through `RequestContext.current`, an `AsyncLocalStorage` instance created by the `currentRequest` middleware. Register `currentRequest` before anything that reads it, including in standalone test apps. Handlers do not need `request`/`response` parameters for this state.
- **Established.** Wrap a callback that Node runs outside the async chain (body-parser's stream events) in `RequestContext.bind`.
- Enforced: ESLint bans `response.locals` outside `http/RequestContext.ts`.
- **Name by role.** `Service` means an injectable, interface-backed class holding business logic (`AuthService`). Ambient or infrastructure state is named for what it is (`RequestContext`, `Database`).

## Errors

- **Established.** Expected failures are returned as `Result<T, E>` (`utils/types`): `[data, null]` or `[null, error]`. A repository returns a `DomainError` subclass from `errors/` (`NotFoundError`, `ForbiddenError`, `ConflictError`); a controller calls `unwrap(result)` (`utils/unwrap`), which throws it, and `errorHandler` maps the class to a status once. Do not add a per-controller mapping table.
- **Established.** A failure with its own meaning gets its own class next to the layer that raises it, extending the nearest generic one (`StaleHouseholdError extends ConflictError` carries the `HOUSEHOLD_CONTEXT_CHANGED` code). The message and code live on the error, not in the controller.
- **Established.** Never write `try`/`catch`. Wrap the throwing call in `tryCatch` (`utils/tryCatch`), branch on the error, and carry on:

  ```ts
  const [json, error] = tryCatch(() => JSON.parse(text));
  if (error) return null;
  ```

  `try`/`finally` stays for cleanup. Enforced: ESLint `TryStatement[handler]`.

- **Established.** Postgres error codes are read through `db/postgresErrors.ts` (`isDeadlock`, `isUniqueViolation`), not by inspecting the error inline.
- **Adopt.** When a service converts an unexpected operational failure into a domain result, log its cause and stable identifiers before returning; do not log credentials, request bodies, or secret URLs.

## Config

- **Established.** The environment is read and validated once in `config.ts` (`readConfig`) and fails fast on a missing `DATABASE_URL` or short `SESSION_SECRET`. Consumers receive it through `Tokens.config`. Enforced: ESLint bans `process.env` outside `config.ts` in `src`.
- **Established.** The pool has connection and query timeouts. Idle-client errors are recorded as `db.pool.error` without leaking connection details; the pool can replace the failed client without crashing the process.
- **Adopt.** Name remaining magic values (advisory lock id, timeouts) as constants.

## Database and migrations

- **Established.** Transactions go through `withTransaction(pool, work)` (`db/transaction.ts`): it commits on success and rolls back on a throw without masking the original error.
- **Established.** A repository authorizes the signed-in user from their current row with `withActor(actorId, policy, action)` (`repositories/access`). A policy is data (`Access.adminOnly`, `Access.householdOwnerOrAdmin`, or a local `IAccessPolicy`), not a branch in the repository, so a new feature adds a policy instead of a new check.
- **Established.** Migrations run in one transaction under an advisory lock, are recorded in `schema_migrations`, and refuse a version whose name changed. Migration SQL is static; use parameters (`$1`) for any value.
- **Adopt.** Give tables `created_at`/`updated_at`.
- **Established.** `migrateCli.ts` logs migration failure details with `exceptionFields`; never add database URLs or query parameters to migration logs.

## Logging

- **Established.** Inject `ILogger` from `Tokens.logger` at the composition root. Emit stable, structured event names and bounded fields; request handlers annotate the request scope so the canonical `http.request` event includes relevant context.
- **Established.** Use `recordSecurityEvent` for authentication and authorization audit events. Record identifiers and reasons, never emails, passwords, cookies or session tokens.
- **Established.** Browser reports enter through the unauthenticated, rate-limited `POST /api/client-logs` controller. Treat every field as untrusted: validate the batch, keep the server allowlist/redaction, and derive user identity only from a verified session.
- **Established.** See [logging.instructions.md](logging.instructions.md) for event names, levels, correlation fields, redaction rules and local log queries.

## Tests

- **Established.** Test doubles live next to the thing they replace as `{Name}.mock.ts` and export `Mock{Name}` (`HealthRepository.mock.ts` -> `MockHealthRepository`, `Database.mock.ts` -> `MockDatabase`). `*.mock.ts` is excluded from the build by `tsconfig.build.json`.
- **Established.** Tests compose the app with `createTestContainer()` and override only what the case needs with `.singleton(token, ...)`.
- **Established.** Serve an app with `withServer(app, async (base) => ...)` (`tests/testServer.ts`) and run PostgreSQL cases in a throwaway schema with `withTestSchema(prefix, async (pool) => ...)` (`tests/testDatabase.ts`), which also routes repositories to that pool.
- **Adopt.** Use PostgreSQL tests as the authority for collation-dependent comparisons and document any mock differences; JavaScript case conversion may disagree. Enforced: PostgreSQL tests, not lint.
- **Established.** Do not overlap `withTestSchema` scopes in one process: it swaps the shared repository connection, so a nested or concurrent scope routes queries to the wrong schema. Await each case or keep cases at top level. Enforced: test failures, not lint.
- Tests run inside the container: `npm run test:api` from the repository root (they include a PostgreSQL smoke test).

## Development seed

- **Established.** A user-visible feature or new table gets development data in `seed/seedHousehold.ts`, so it is not empty after `npm run seed -- --reset`. Write it through services, so it passes the same validation as real use; write directly only data no service can create (imported calendars). Enforced: the seed test in `tests/postgres.test.ts` seeds an empty schema and fails for any table with no rows unless it is in `seedExemptTables` with a reason.
- **Established.** Verify seed changes with that test, not by resetting the shared dev database.

## Background jobs

- **Established.** Background work runs in the separate `worker` service (`src/worker.ts`), never in the API process. The queue is the `jobs` table, claimed with `FOR UPDATE SKIP LOCKED` by `PostgresJobRepository`.
- **Established.** A job type is an `IJobHandler` (`kind`, zod `payload`, `run(payload, signal)`) registered with the `JobRunner` in `composition.ts`. Throwing retries with backoff; throwing `PermanentJobError` does not. Recurring work is an `IJobSchedule` given to the `JobScheduler`, which deduplicates each time slot.
- **Established.** Handlers have no `RequestContext`; put the household or user IDs they need in the payload. Enqueue from other code with `IJobRepository.enqueue`, using a `dedupeKey` when repeats must be ignored.
- **Established.** Admins inspect the queue through `/api/jobs` (`JobController`, `PostgresJobDashboardRepository`). It never returns payloads, which may later hold feed URLs or other secrets.

## Other

- **Established.** Calendar subscriptions read iCalendar feeds through `ICalendarFeedReader` (`calendar/`): `fetchFeed` only fetches public https addresses (it refuses private, loopback and Tailscale ranges at connect time and after redirects, with size and time limits) and `parseIcs` expands series into single occurrences for the import window. Imported events are upserted by `events.remote_id`. The OAuth-shaped `ICalendarImportPort` is still unused.
- **Established.** Secrets at rest (feed addresses) are sealed with `SecretBox` (AES-256-GCM, `CREDENTIALS_KEY`), never returned by the API and never logged. A `FeedError` message is safe to show; any other failure logs only its kind.
