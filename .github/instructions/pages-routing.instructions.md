---
description: "Page and route structure: Layout.tsx and routes.ts at every level, dev-only pages, lazy loading and chunk recovery, and service worker app-shell updates. Use when changing a route, PageOutlet, or the offline build and navigation."
applyTo: "{frontend/src/pages/**,frontend/src/App.tsx,frontend/src/main.tsx,frontend/src/components/navigation/PageOutlet/**,frontend/sw.js,frontend/vite.config.ts}"
---

# Pages and routing

## Convention

**Every directory level under `pages/` has exactly two structural files, named exactly `Layout.tsx` and `routes.ts`.**

```
pages/
  Layout.tsx        shell for this level; renders <Outlet />
  routes.ts         exports `routes: RouteObject`
  styles.module.css (if the layout needs styles)
  HomePage.tsx  KioskPage.tsx  NotFoundPage.tsx
  dev/
    Layout.tsx  routes.ts  DevPage.tsx  NotificationsPage.tsx
```

- `routes.ts` exports a single `routes: RouteObject`: this level's route with its own `Layout` as `Component` and its pages as `children`. Use `Component:` rather than `element:` so the file stays `.ts`; use `createElement` only when a page needs props.
- **A level owns its own path segment** (`dev/routes.ts` sets `path: "dev"`). A parent imports the child's `routes` and nests it; it never imports the child's `Layout`.
- `App.tsx` is only `useRoutes([routes])` with the root `routes`.
- Pages are named `FooPage`, composed from components, and hold no data logic.
- There are no barrels in `pages/`.

## Lazy pages

- **Established.** Every app page is `lazyPage(() => import("./FooPage").then((module) => module.FooPage))` from `utils/routing`, so the first screen downloads only the shell and its own page. Layouts stay eager. Enforced: ESLint `no-restricted-imports` in `pages/**/routes.ts` rejects a value import of `./*Page`.
- The root `Layout` renders `PageOutlet` (`components/navigation/PageOutlet`) instead of `Outlet`: it shows `PageFallback` while a page loads and, once the first page has rendered, `preloadPages()` fetches the others one at a time in idle time. Enforced: `e2e/tests/page-loading.spec.ts`.
- **Recover rejected route imports at the outlet.** Keep an `ErrorBoundary` outside the route's `Suspense` boundary, reset it when the path changes, and offer a page reload: resetting the boundary alone does not retry a rejected React lazy import. Enforced: `e2e/tests/page-loading.spec.ts` blocks the login chunk and verifies reload recovery.
- **Keep the offline shell on one build revision.** The production worker serves its own precached HTML and chunks for controlled navigations, online or offline, until the next worker activates. A waiting worker does not take over live tabs. The worker never handles API requests. Enforced: `e2e/tests/offline-shell.spec.ts` verifies offline deep links and the waiting-worker update case.

## Dev-only pages

- Live in `pages/dev/` and are mounted at `/dev`. `dev/routes.ts` keeps the list of pages (path, title, description, lazy component); `DevPage` receives it as a prop and renders the links.
- The root `routes.ts` includes `dev` only when `!EnvironmentService.isProduction()`. The account menu's "Dev" link follows the same check. Unknown `/dev/...` paths in production hit the 404 page.
- **Dev pages, `DevPage` included, use `React.lazy`, not `lazyPage`**, so production never preloads them. `dev/Layout.tsx` wraps the `Outlet` in `Suspense` with `PageFallback`. React Router's `lazy` route option needs a data router, which this app does not use.
- A dev page imports its dev-only components **by module path**, never through a barrel, so they stay in the lazy chunk. Check with a throwaway `vite build --outDir /tmp/x` and look at the emitted chunks.

## Routing

- Use `react-router` (`BrowserRouter` in `main.tsx`, `NavLink`/`Link` for navigation, never bare `<a href>` for internal links).
- View transition names on containers come from React `<ViewTransition default="none">` boundaries, never permanent CSS names, so page and tab enter/exit never pick them up. A parent boundary only updates for its own DOM changes or resize, not its nested boundaries', so put them on the element that changes, not high in the tree: `CheckList` and the kiosk panel use `update="task-checklist"`, and `TabPanel` maps `update` to `tab-panel` only for the `tabs-*` types. CSS keeps `view-transition-group: contain`. The one static name is `app-main` on `main`, which matches the Layout boundary that animates `nav-forward` / `nav-back`. Data hooks and controllers never add transition types; transition behavior stays in components.
- On in-page tab changes, leave `main` uncaptured so the live tab buttons can receive input. Hide the old root snapshot so it cannot leave a stale card surface behind the resizing card. Clip the tab panel's snapshot group to the live scroller and keep the floating `AddButton` snapshot above the sliding rows.
- Keep the view-transition overlay pointer-transparent. Input still targets the live DOM, not captured elements. If a tab is selected during a tab slide, apply the new selection urgently instead of queuing a second slide.
- Production needs the server to serve `index.html` for unknown paths so deep links like `/kiosk` work. Vite's dev server already does.
