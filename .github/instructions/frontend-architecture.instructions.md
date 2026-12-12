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

- One folder per feature (`services/household/`) with an `index.ts` barrel; import from the folder, not its files. A service is a **static class** named `FooService` in `FooService.ts`, with static async methods (`HealthService.getHealth`). Static methods keep call sites trivial and can be passed as loaders.
- Interfaces, error classes (`errors/`) and zod schemas (`fooSchemas.ts`) the service needs live in their own files beside it, not inside the service file.
- A service fetches, checks the status code against a **named constant** of accepted codes, validates the body, and returns typed data. It throws on failure.
- **Validate every response** with `zodValidate(json, schema)` from `utils/validation`. It returns a `Result` and preserves the original object. Never trust `response.json()` as a type.
- **Read a body with `readJson(response, schema)`**, which reads, validates and throws in one call. Use `zodValidate` directly only for a body read another way (an error body read with `.json().catch(() => null)`). Enforced: ESLint bans `zodValidate(await x.json(), ...)`.
- Household-scoped requests go through `householdRequest` (`services/household`), which sets the headers, checks the status and turns a household-changed conflict into `HouseholdContextChangedError`. It turns a 401 into `SessionExpiredError`, a `StaleContextError`, so the controller reloads the user and an expired or revoked session reaches the login screen; components do not handle 401s.
- Protected loaders outside `householdRequest` also throw `SessionExpiredError` on 401. Their resource owner rechecks the user on initial-load errors, `onRefreshError` (cached data can hide a rejection), and writes. Password changes return `false` only for the validated `INCORRECT_CURRENT_PASSWORD` code, not an ordinary session 401.
- Accept an optional `AbortSignal` and pass it to `fetch`.
- `EnvironmentService` is the only place that reads `import.meta.env`. Everything else asks it (`isProduction()`). Enforced: ESLint.

## Contexts (`contexts/`)

Global server state that many screens need: who the user is, which household they are in. One folder per subject (`contexts/user/`, `contexts/household/`) with an `index.ts` barrel.

- **Below a scope, read non-null values that never suspend.** Under `RequireUser`, `useSignedInUser()` returns the `IUser`; under `HouseholdScope` (`components/household`), `useCurrentHousehold()` returns the `IHouseholdData`. Do not write `if (!user || !household) throw`. The nullable, suspending `useUser()` and `useHousehold()` are only for code above those scopes that handles "signed out" or "no household" itself (`UserMenu`, `Login`, the household page).
- **A resource has a store context and a resolved-value context.** The store (`useResourceStore(todos)`) holds `promise`, `refresh`, `isRefreshing` and the commands, and never suspends. `ResolveHouseholdResource` (built on `ResolveResource` from `utils/resource`) calls `use(promise)` once inside the boundary and provides the value, so `useResourceValue(todos)` returns `ITodoItem[]` without suspending. Read the value with the value hook; use the store only to act or to build a boundary. Do not call `use()` on a store's promise outside `contexts/`.
- **A controller owns the resource.** `useUserController` and `useHouseholdController` compose `useResource`, run the writes, and perform the refreshes those writes imply, so no caller has to refresh afterwards. A `StaleContextError` reloads what it invalidated, then rethrows. Only the household controller decides what a stale household reloads.
- **Household-scoped resources build on `useHouseholdResource(name, load, key?)`** (`contexts/household`). It supplies the current household, the stable loader per household, name and key (so `load` may be inline when `key` names its arguments), the stale-load handling and `write`.
- **Declare a household resource with `defineHouseholdResource({ name, load, key?, commands })`** in one file (`contexts/todo/todos.ts`, `contexts/calendar/calendarEvents.ts`). A resource with arguments takes them as `load`'s third parameter and names them with `key`; equal keys must mean equal arguments. Then use the shared `HouseholdResourceProvider` (`args` when it has them), `ResolveHouseholdResource`, `useResourceStore(resource)` and `useResourceValue(resource)`. No per-resource context, provider, resolver or hooks. Todos and calendars use it. **Adopt** for chores and groceries when you touch them.
- **Established.** A controller's writes share one `write(work, onSuccess = refresh)`: on a `StaleContextError` it invalidates and rethrows, on another error it rethrows, on success it runs `onSuccess`. A write that changes more than its own resource passes a wider reload (`create` passes `invalidate`) instead of refreshing again after `write`.
- **A provider puts the controller in context** (`UserProvider`, `HouseholdProvider`, `HouseholdResourceProvider`) and renders no UI. `UserProvider` is mounted in `main.tsx`.
- **Established.** Data scoped to a parent is remounted when the parent changes, so a different parent never sees the previous data: `<HouseholdProvider key={user.id}>` in `RequireUser`, and `HouseholdScope` keys its children by household id, so providers below it need no key of their own. A provider's own arguments are not a key: new `args` load in place, so change them in a transition (`<HouseholdResourceProvider resource={calendarEvents} args={range}>`).
- Contexts may read earlier contexts (`household` reads `user`), never the reverse.

## View-models (`view-models/`)

- A view-model is a `useFooViewModel` hook for one screen. It reads contexts (`useUser`, `useHousehold`), owns the screen's presentation state (busy, status message, remount keys), derives what the UI needs (`canManage`, `isAdmin`) and exposes commands already bound to the loaded data (`update(input)`, not `update(id, input)`).
- It is not a data layer: loading, caching and invalidation belong in a context controller. A view-model that only forwards service calls is a sign the logic is in the wrong place.
- It never renders JSX and never imports from `components` or `pages`.
- **Established.** Commands run outside a `Form` (a checkbox, a delete button) all go through one `act` in the view-model, backed by `useSubmission`. `act` resolves to a user-facing message or `null` and never throws, so the component only notifies. When a `Form` wraps such a command, its `action` maps the message to an outcome: `error ? { error } : undefined`. Example: `useTodoItemViewModel`.
- Generic form hooks (`useSubmission`, `useFormInput`) live here too.

## Utils (`utils/`)

- `utils/types` holds shared types (`Result`). `utils/validation` holds validation helpers (`zodValidate`, `readJson`). `utils/resource` holds `useResource`, the promise-and-refresh hook (see data-fetching). Each folder has an `index.ts` barrel. Utils import nothing from other layers.

## Known trade-off

Static services cannot be injected. Tests mock the module, or pass a loader into the hook. Revisit if services gain state or need test doubles.
