---
description: "How to load async data in React here: promises read with use(), Suspense and a custom ErrorBoundary. Use when fetching data, adding a view-model, handling loading or error states, or touching useResource or ErrorBoundary."
applyTo: "frontend/src/{contexts,view-models,components}/**"
---

# Async data in React

Do not model loading with `loading`/`error`/`data` flags and chained `setState` calls. Model it as **a promise read with `use()`** under `Suspense` and an `ErrorBoundary`.

## Shape

```
HealthCard            owns the promise (useHealthViewModel -> useResource)
  ErrorBoundary       catches rejection; resetKeys={[promise]}
    Suspense          shows the pending fallback
      HealthStatus    calls use(promise) and renders the result
```

## Rules

- **The component that calls `use()` must be a child of the boundaries.** A boundary only catches its descendants.
- **The promise is created by an already-mounted parent.** A component that suspends on its first render loses its state, so a promise created there would be recreated forever.
- **`useResource(load)`** (`utils/resource`) keeps `{ promise, controller }` in one state object and returns `{ promise, refresh, isRefreshing, replace }`. Use it instead of writing new fetch state by hand. `replace(value)` installs a known result without a request (after a write that returned it).
- **`refresh` and `replace` are stable and always abort the newest request**, not the one the calling render saw, so a write may call them after an `await`.
- **`useResource` shares one request per `load` function** until the mounted consumer unmounts or a load fails. Suspense throttling and StrictMode discard the state of renders that never commit, and without sharing each retry refetched (a hard load of the household page made about 23 requests). Pass a stable `load` (a static method or module function), not an inline arrow, or sharing is lost. Household-scoped resources get this from `useHouseholdResource`, which caches one loader per household, resource name and key.
- **Refresh in a transition** so the old result stays visible while the next loads.
- **Revalidate session-wide state when the app returns to the foreground** with `useRefreshOnVisible(refresh)` (`utils/resource`) in its controller, which refreshes after the page was hidden at least 30 seconds. Use it instead of polling for state that rarely changes but can be revoked elsewhere, such as the signed-in user (`useUserController`).
- **A loaded result survives a failed refresh and a remount.** Once a load has succeeded, `refresh()` falls back to it if the next load fails (a poll with poor signal does not blank the page; `onRefreshError` sees the error, and `useHouseholdResource` uses it to catch stale households). A failed or first load still rejects, so the boundary's retry works. `useResource` also remembers each `load`'s last result, so a remount (returning to a tab) shows it at once and reloads it instead of showing the skeleton. `useDeferredValue` cannot do this: a fresh mount has no previous value.
- **Abort on refresh only**: `refresh()` aborts the current request, then starts a new one. Never abort inside a `useState` initializer: StrictMode runs it twice and may keep either result.
- **No refs read or written during render.** Keep the controller in state beside its promise. Enforced: `react-hooks/refs`.
- **Attach a no-op `.catch` to a side branch** of every loader promise so an aborted, unread request does not log an unhandled rejection.
- **`ErrorBoundary` is our own class component** (`components/errors/ErrorBoundary`): `fallback` (node or function), `resetKeys`, `onError`. Do not add a boundary library.
- **Use `ResourceBoundary` for a context resource** (`components/errors/ResourceBoundary`): given the store, a `fallback`, failure text and a notification, it renders the `ErrorBoundary` (reset by the promise), the retry and `Suspense`. For a controller-owned household resource, compose it with the feature provider and resolver inside `HouseholdScope` (`TodoBoundary`). Existing declarative resources use the wrappers in `components/household`: `HouseholdResourceBoundary` or, when the provider is mounted higher because something outside the boundary writes to it, `HouseholdResourceLoadBoundary` (`CalendarEventsBoundary`).
- **Reset by key.** Pass the promise in `resetKeys` so a refresh clears a previous error.
- **Poll resources displayed together on one tick.** Refresh both stores in one `usePolling` callback (to-do items and lists) so shared metadata stays current. Enforced: `e2e/tests/todo-list-management.spec.ts`.
- **Tolerate mismatched snapshots even when polling together.** Keep records with missing partners visible in a neutral group ("List unavailable"), and fall back to the unfiltered view when a filter selection disappears. For editable selections, see [components](components.instructions.md). Enforced: `useTodoViewModel.test.ts`.
- **Report resource failures to the user, not only inline.** Use the resource boundary's `onError` to queue an error notification with a stable `key`, so repeated failures show one banner. See [pages-routing](pages-routing.instructions.md#lazy-pages) for route chunk recovery.

## Fallbacks

The goal is no layout shift and no "Loading…" text.

- **The component that suspends owns its fallback**, in `Fallback.tsx` beside its `index.tsx`, exported as `<Component>Fallback` (`AgendaView/Fallback.tsx` exports `AgendaViewFallback`). Fallbacks are not exported from barrels. A component whose workspace suspends (`Todos` renders `TodoWorkspace`) keeps it in its own folder.
- **Fallbacks are built from `components/loading`**: `LoadingRegion` at the root (a `role="status"` label for screen readers, an `aria-hidden` skeleton), then `Skeleton` and `SkeletonText`. Reuse building-block fallbacks such as `FormFallback`, `TextFieldFallback` and `AssigneeSelectFallback`.
- **For a reusable placeholder, `withSkeleton` can hide the choice inside the component.** The fallback renders the usual component without data props inside `LoadingRegion`, which selects its colocated placeholder; outside the region, pass the usual data props. The resource boundary still owns when the fallback appears. If a loading region also contains real headings or controls, set `ariaHidden={false}` and ensure each placeholder is `aria-hidden`.
- **Mirror the real layout.** Use the real component's CSS module classes for containers (rows, lists, cards) and fill them with skeletons, so the content lands where the skeleton was. Static text, such as a page or card heading, stays outside the boundary.
- **Boundaries take a required `fallback`** (`IBoundaryProps`) and pass it to every nested `ResourceBoundary`, so a chain (household, then calendars) shows one skeleton instead of a sequence of messages. The consumer passes its own fallback: `<TodoBoundary fallback={<TodosFallback />}>`.
- **A failure keeps the footprint**: `ResourceBoundary` shows the failure and retry over the still, dimmed fallback.
- **Prefer a transition to a fallback again.** Refreshes and changes of arguments (a calendar range) run in a transition so the old result stays on screen, dimmed with `isPending`. Do not key a provider by its arguments; that mounts a new Suspense boundary, which always shows its fallback. `useResource` replaces its promise when `load` changes.
- Enforced: ESLint `no-restricted-syntax` rejects a `fallback` that is text or a bare HTML element.

## Hook rules

`react-hooks` recommended rules are errors. Do not suppress them; restructure the code.

## Known caveat

Clicking Refresh while the first request is still pending aborts it, and the error fallback can flash until the new promise lands.
