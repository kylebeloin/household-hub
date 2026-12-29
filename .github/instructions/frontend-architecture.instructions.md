---
description: "Frontend layering, models, zod validation, services, contexts and view-models. Use when adding or changing anything under frontend/src/models, services, contexts, utils, view-models, or when validating API responses or reading the current user or household."
applyTo: "frontend/src/{models,services,contexts,utils,view-models}/**"
---

# Frontend architecture

## Layers

Dependencies point one way, from higher to lower:

`pages` -> `components` -> `view-models` -> `contexts` -> `services` -> `models` -> `utils`

Enforced: ESLint `no-restricted-imports` per layer. A lower layer importing a higher one fails lint.

## Models (`models/`)

- One file per resource: the `IFoo` interface and its zod schema together.
- **Schema is tied to the interface with `satisfies`**: `export const fooSchema = z.object({...}) satisfies z.ZodType<IFoo>`. The compiler then fails if they drift.
- Export through `models/index.ts`; import from `../models`.

## Services (`services/`)

- One folder per feature (`services/household/`) with an `index.ts` barrel; import from the folder, not its files. Most services are **static classes** (`HealthService.getHealth`). Services with `@cached` reads export a **named singleton instance** aliased by the barrel as the service name (`CalendarEventService.list`); keep loaders stable when passing instance methods to `useResource`. Session and invalidation decorators also work on static methods.
- **Keep offline effects in service decorators.** Use `@setsOfflineUser` and `@endsOfflineSession` for session operations; `OfflineCache` owns the authenticated scope and guards against stale lookups. Only the current-user lookup restores a validated local user snapshot on a network failure, and only before the server-provided expiry. Keep that snapshot separate from saved reads so read invalidation doesn't sign the user out; an authoritative 401 or successful sign-out clears both. Never store credentials or the session token. Enforced: ESLint blocks direct imports of `services/offline` above the service layer.
- **Offline reads opt in per method** with `@cached({ key })` from `services/offline`, directly above `@validate([inputSchema, outputSchema])`. The cache reuses the required output schema to validate stored data. `@cache("stable-namespace")` on the service class supplies the namespace; the method decorator combines it with the method name and defaults the cache version to `1`. The key covers all result-changing arguments (not the abort signal). A read whose live result can be newer than its scope uses `matches` to prevent saving or restoring the wrong result. Only network failures can fall back to validated IndexedDB data; 401, household conflicts, aborts, and malformed entries still reject.
- Interfaces, error classes (`errors/`) and zod schemas (`fooSchemas.ts`) the service needs live in their own files beside it, not inside the service file.
- A service fetches, checks the status code against a **named constant** of accepted codes, validates the body, and returns typed data. It throws on failure.
- **Validate every JSON response with its Zod schema.** Never trust `response.json()` as a type.
- **Use `readJson(response, schema)` on methods without an output validation decorator.** It reads, validates and throws in one call. Use `zodValidate` directly for a body read another way (such as an error body read with `.json().catch(() => null)`); it returns a `Result` and preserves the original object. Enforced: ESLint bans `zodValidate(await x.json(), ...)`.
- **Adopt: move response validation from `readJson` to `@validate([inputSchema, outputSchema])`.** After checking status, return `response.json()` and let the output schema validate it; keep the declared return type aligned with the schema. If supplied, the input schema validates the full argument tuple before key generation for cached reads. Enforced: the decorator rejects invalid results at runtime; adoption is checked in review.
- **Invalidate only reads affected by an ordinary write.** Use `@invalidatesOfflineReads` at the service boundary to target the current user's household and affected resources. Reserve a full clear for session or household scope changes. Cleanup failures are logged without rejecting the saved write; controllers still own the screen refresh. Enforced: ESLint rejects the full-clear decorator in calendar services; the offline cache suites verify the affected and preserved reads.
- **Confirm API reachability before clearing offline status.** A browser `online` event only triggers a recheck, and a cached response is not a live response. `OfflineStatusService` clears the offline flag on a successful API read or health check. Enforced: `OfflineStatusService.test.ts` and `calendar-offline-cache.spec.ts`.
- Household-scoped requests go through `householdRequest` (`services/household`), which sets the headers, checks the status and turns a household-changed conflict into `HouseholdContextChangedError`. It turns a 401 into `SessionExpiredError`, a `StaleContextError`, so the controller reloads the user and an expired or revoked session reaches the login screen; components do not handle 401s.
- Protected loaders outside `householdRequest` also throw `SessionExpiredError` on 401. Their resource owner rechecks the user on initial-load errors, `onRefreshError` (cached data can hide a rejection), and writes. Password changes return `false` only for the validated `INCORRECT_CURRENT_PASSWORD` code, not an ordinary session 401.
- Accept an optional `AbortSignal` and pass it to `fetch`.
- `EnvironmentService` is the only place that reads `import.meta.env`. Everything else asks it (`isProduction()`). Enforced: ESLint.

## Contexts (`contexts/`)

Global server state that many screens need: who the user is, which household they are in. One folder per subject (`contexts/user/`, `contexts/household/`) with an `index.ts` barrel.

- **Below a scope, read non-null values that never suspend.** Under `RequireUser`, `useSignedInUser()` returns the `IUser`; under `HouseholdScope` (`components/household`), `useCurrentHousehold()` returns the `IHouseholdData`. Do not write `if (!user || !household) throw`. The nullable, suspending `useUser()` and `useHousehold()` are only for code above those scopes that handles "signed out" or "no household" itself (`UserMenu`, `Login`, the household page).
- **A resource has a store context and a resolved-value context.** The store holds `promise`, `refresh`, `isRefreshing` and the commands, and never suspends. A resolver built on `ResolveResource` from `utils/resource` calls `use(promise)` once inside the boundary and provides the value. Read the value with the value hook; use the store only to act or to build a boundary. Do not call `use()` on a store's promise outside `contexts/`.
- **Adopt: a named `useFooController` owns each feature resource.** Controllers compose resource hooks, run writes and decide which resources those writes refresh, so callers invoke domain commands without passing refresh callbacks. This keeps data coordination out of view-models. `useTodosController` and `useGroceryListController` follow this structure; migrate declarative calendar resources to it.
- **Household-scoped resources build on `useHouseholdResource(name, load, key?)`** (`contexts/household`). It supplies the current household, the stable loader per household, name and key (so `load` may be inline when `key` names its arguments), the stale-load handling and `write`.
- **Existing declarative resources** (such as `contexts/calendar/calendarEvents.ts`) use `defineHouseholdResource` and the shared `HouseholdResourceProvider`, `ResolveHouseholdResource`, `useResourceStore(resource)` and `useResourceValue(resource)` until migrated. Resources with arguments name them with `key`; equal keys must mean equal arguments.
- **Established.** A controller's writes share `write(work, onSuccess = refresh)`: on a `StaleContextError` it invalidates and rethrows, on another error it rethrows, on success it runs `onSuccess`. Use `writeResult` when the caller needs the saved value, such as a new item's id. Both start the work inside the same error handler. A write that changes more than its own resource passes a wider reload (`create` passes `invalidate`) instead of refreshing again after `write`.
- **The controller owns cross-resource invalidation.** It may read another resource's store and refresh both in the write's success callback; its provider must be inside the other resource's provider. For list deletion, the to-do list controller obtains the to-do store and exposes `remove(id)`; the view-model does not choose or pass a refresh. This targets the mounted stores, not independently mounted providers. Enforced: review.
- **A provider puts the controller in context** (`UserProvider`, `HouseholdProvider`, `GroceryListProvider`) and renders no UI. `UserProvider` is mounted in `main.tsx`.
- **Established.** Data scoped to a parent is remounted when the parent changes, so a different parent never sees the previous data: `<HouseholdProvider key={user.id}>` in `RequireUser`, and `HouseholdScope` keys its children by household id, so providers below it need no key of their own. A provider's own arguments are not a key: new `args` load in place, so change them in a transition (`<HouseholdResourceProvider resource={calendarEvents} args={range}>`).
- Contexts may read earlier contexts (`household` reads `user`), never the reverse.

## View-models (`view-models/`)

- A view-model is a `useFooViewModel` hook for one screen. It reads contexts (`useUser`, `useHousehold`), owns the screen's presentation state (busy, status message, remount keys), derives what the UI needs (`canManage`, `isAdmin`) and exposes commands already bound to the loaded data (`update(input)`, not `update(id, input)`).
- It is not a data layer: loading, caching and invalidation belong in a context controller. A view-model that only forwards service calls is a sign the logic is in the wrong place.
- It never renders JSX and never imports from `components` or `pages`.
- **Established.** Commands run outside a `Form` (a checkbox, a delete button) all go through one `act` in the view-model, backed by `useSubmission`. `act` resolves to a user-facing message or `null` and never throws, so the component only notifies. When a `Form` wraps such a command, its `action` maps the message to an outcome: `error ? { error } : undefined`. Example: `useTodoItemViewModel`.
- Generic form hooks (`useSubmission`, `useFormInput`) live here too.

## Utils (`utils/`)

- `utils/types` holds shared types (`Result`). `utils/validation` holds validation helpers (`zodValidate`, `readJson`). `utils/resource` holds `useResource`, the promise-and-refresh hook (see data-fetching). `utils/routing` holds `lazyPage` and `preloadPages` (see pages-routing). Each folder has an `index.ts` barrel. Utils import nothing from other layers.

## Known trade-off

Static services cannot be injected. Tests mock the module, or pass a loader into the hook. Revisit if services gain state or need test doubles.
