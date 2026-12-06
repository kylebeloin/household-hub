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
- **`useResource` shares one request per `load` function** until the mounted consumer unmounts or a load fails. Suspense throttling and StrictMode discard the state of renders that never commit, and without sharing each retry refetched (a hard load of the household page made about 23 requests). Pass a stable `load` (a static method or module function), not an inline arrow, or sharing is lost. A loader that needs an argument is cached one per argument object in a module-level `WeakMap` (`loaderFor(household)` in `useTodoController`).
- **Refresh in a transition** so the old result stays visible while the next loads.
- **Abort on refresh only**: `refresh()` aborts the current request, then starts a new one. Never abort inside a `useState` initializer: StrictMode runs it twice and may keep either result.
- **No refs read or written during render.** Keep the controller in state beside its promise. Enforced: `react-hooks/refs`.
- **Attach a no-op `.catch` to a side branch** of every loader promise so an aborted, unread request does not log an unhandled rejection.
- **`ErrorBoundary` is our own class component** (`components/errors/ErrorBoundary`): `fallback` (node or function), `resetKeys`, `onError`. Do not add a boundary library.
- **Reset by key.** Pass the promise in `resetKeys` so a refresh clears a previous error.
- **Report to the user, not only inline.** Use the boundary's `onError` to queue an error notification with a stable `key`, so repeated failures show one banner.

## Hook rules

`react-hooks` recommended rules are errors. Do not suppress them; restructure the code.

## Known caveat

Clicking Refresh while the first request is still pending aborts it, and the error fallback can flash until the new promise lands.
