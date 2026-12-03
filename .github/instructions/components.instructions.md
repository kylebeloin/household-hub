---
description: "Component folder layout, CSS Modules, barrels, accessibility and the notification system. Use when creating or editing components, styling, or showing messages, toasts or error banners."
applyTo: "frontend/src/components/**"
---

# Components

## Layout

- Group by domain, then one folder per component: `components/<domain>/<Component>/index.tsx` and `styles.module.css`. Example: `navigation/Footer/index.tsx`.
- Style with **CSS Modules** only, in `styles.module.css` (the `.module.css` suffix is required for class-name scoping).
- **Give elements explicit class names.** Do not style by element selector (`.header a`); it couples CSS to markup.
- Components are presentational. Data comes from a view-model hook in the nearest stateful component.
- Props interfaces are `IFooProps` (`I` prefix) and live in the component file unless shared.
- `components/index.ts` is the public barrel. **Heavy or dev-only components are not exported from barrels**; import them by module path so they stay out of the main bundle (barrels are evaluated by it).

## Accessibility (required)

- A skip link and real landmarks: `header`, `nav` with `aria-label`, `main`, `footer`.
- Section headings are linked with `aria-labelledby`.
- **Live regions stay mounted**: render the container always and change its content, or screen readers will not announce it. Use `role="alert"` for errors and `aria-live="polite"` for status.
- Use `NavLink` so `aria-current="page"` is set for you.
- Icon-only buttons need an `aria-label`.

## Notifications (`components/notifications`)

- Mount `NotificationProvider` once (in `main.tsx`). Queue with `const notify = useNotification()`; it returns the id.
- `options.isError: true` shows in `ErrorBanner` (top, `role="alert"`). Everything else shows in `NotificationToasts` (bottom right).
- **Pass a stable `key`** for anything that can repeat. A repeated key replaces the earlier entry and restarts its timer instead of stacking.
- Default duration is 10 seconds; override with `options.duration`.
- `type` is `NotificationType.Basic` (title and body) or `NotificationType.Custom` (JSX). Narrow with the guards in `types/guards`, not casts.
- `onClick` renders the body as a button; do not put interactive elements inside such a notification.

## Not yet adopted

Colours are hard-coded hex values in CSS Modules. Prefer CSS custom properties on `:root` for new work, and migrate old values when touched.
