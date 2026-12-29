---
description: "Component folder layout, CSS Modules, design tokens, barrels, forms, accessibility and the notification system. Use when creating or editing components or forms, styling or CSS, choosing colours or spacing, or showing messages, toasts or error banners."
applyTo: "frontend/src/{components/**,**/*.css}"
---

# Components

## Layout

- Group by domain, then one folder per component: `components/<domain>/<Component>/index.tsx` and `styles.module.css`. Example: `navigation/Footer/index.tsx`. A component that suspends also has `Fallback.tsx` (see [data fetching](data-fetching.instructions.md#fallbacks)).
- Style with **CSS Modules** only, in `styles.module.css` (the `.module.css` suffix is required for class-name scoping).
- **Give elements explicit class names.** Do not style by element selector (`.header a`); it couples CSS to markup.
- Components are presentational. Global data comes from a context (`useUser()`, `useHousehold()`); screen state comes from a view-model hook in the nearest stateful component.
- Props interfaces are `IFooProps` (`I` prefix) and live in the component file unless shared.
- **Established.** A form's field values type is `I{Component}FormInputs` in its own file beside the component (`Login/ILoginFormInputs.ts`), passed to `useFormInput<T>()`.
- **Adopt.** An edit form compares against values captured when editing began and sends only changed fields, so a refresh cannot turn another user's edit into an unintended overwrite. Enforced: concurrent-edit tests, not lint.
- **Established.** `Form`'s `action` throws for a failure (shown with `messages.failed` and a notification) and returns an `IFormOutcome` (`{ error }` or `{ message }`) for an expected result that is not an exception, such as a message from a view-model command.
- **An inline create field owns Enter.** When not composing text, prevent the field's Enter default and run the same guarded action as its create button, not the parent form's submit. Enforced: `e2e/tests/todo-list-management.spec.ts`.
- **Preserve drafts when a selected option is deleted.** Show the choice is unavailable and validate it against the latest options before saving. Require a new choice rather than silently switching the draft to another target. Enforced: `e2e/tests/todo-list-management.spec.ts`.
- **Established.** There is no root `components` barrel. Import a domain's folder (`components/calendar`) or a component's module path (`components/navigation/AppBar`), so a page or the app shell loads only the components it uses; in development each module is a separate request, and a root barrel would pull every feature into the first screen. **Heavy or dev-only components are not exported from domain barrels either**; import them by module path. Enforced: the barrel is deleted, and the page-loading end-to-end test fails if the first screen waits on another page.

## Accessibility (required)

- A skip link and real landmarks: `header` (the `AppBar`), `nav` with `aria-label`, `main`. There is no footer.
- **The page `h1` is `PageTitle`**, which renders into the app bar so it stays visible while content scrolls. One per page; pass `id` when a section is `aria-labelledby` it.
- Section headings are linked with `aria-labelledby`.
- **Live regions stay mounted**: render the container always and change its content, or screen readers will not announce it. Use `role="alert"` for errors and `aria-live="polite"` for status.
- Use `NavLink` so `aria-current="page"` is set for you.
- Icon-only buttons need an `aria-label`.

## Overlays and touch (`components/overlays`)

The main device is a phone or a tablet in kiosk mode. Design for touch first.

- **Editing happens in an overlay, not inline.** Use `Modal` for a full form, `Popover` for a short panel tied to what was tapped (it becomes a bottom sheet on compact screens), and `ConfirmDialog` before a destructive action. Never use `window.confirm`, `alert` or `prompt` (lint enforces this).
- **A page's create action is one `AddButton`** (`actions/AddButton`, floating bottom right) that opens a `Modal` with the add form. No inline add forms or separate "Add"/"New" buttons on the page The exception is rapid entry: an open grocery list docks its add field at the bottom of `main` instead (`grocery/GroceryQuickAdd`, sticky with `bottom: calc(-1 * var(--main-end-padding))`, lifted over a keyboard by `useKeyboardOverlap` from `utils/viewport`). Such a form passes `keepEnabledWhilePending` to `Form` so the field keeps focus, and the phone keyboard, between adds; `useSubmission` still drops a second submit.
- **An ordinary tap on a list row never edits or deletes.** A row with details gives `CheckToggle` an `onOpen`: then only the circle toggles and the text opens the row (8px apart). Edit, delete and other rare actions sit behind one `actions/RowMenu` (a quiet ⋯ `IconButton`), and deleting still goes through `ConfirmDialog`. Do not put edit or trash icons on every row. Enforced: `e2e/tests/todo-list-management.spec.ts`, `e2e/tests/grocery-list-items.spec.ts`.
- Show an action's error inside the overlay that ran it; do not close the overlay on failure.
- `Tooltip` only repeats something already available, such as an accessible name. Touch screens never show it, so it must not hold essential information. Do not use the `title` attribute for hints.
- Place overlays with `utils/overlay` (`placeOverlay`, `useOverlayPlacement`). CSS anchor positioning is not supported on the target iPad. Pass `sides` as a module constant.
- Overlays handle Escape themselves and stop propagation, so the innermost one closes alone. A `Popover` focuses its first field when it opens, so do not use `autoFocus` inside one.
- Under `@media (pointer: coarse)`, give anything tappable at least `var(--tap-target)` (or 1.75rem for dense calendar chips). Keep `:hover` styles inside `@media (hover: hover)`.
- Use `useMediaQuery(compactQuery)` from `utils/media` when a layout changes on small screens, such as collapsing a filter behind a button.
- **The document never scrolls.** `pages/Layout.tsx` is a `100dvh` grid: `AppBar` on top, `main` (the only scroller) and `TabBar` at the bottom, which becomes a side rail on wide screens. Do not rely on window scroll; pad fixed chrome with `env(safe-area-inset-*)`.
- **Established.** View-transition snapshots paint above the whole page and ignore `overflow`, so a scroller that holds animated items is a named `view-transition-group: contain` group with `animation: none` and clipped `::view-transition-group-children` (`app-main` on `main`, `kiosk-tasks`; see `global.css`). Otherwise moving items cover the app bar and tab bar. Enforced: `e2e/tests/home-checklist-transitions.spec.ts`.

## Notifications (`components/notifications`)

- Mount `NotificationProvider` once (in `main.tsx`). Queue with `const notify = useNotification()`; it returns the id.
- `options.isError: true` shows in `ErrorBanner` (top, `role="alert"`). Everything else shows in `NotificationToasts` (bottom right).
- **Pass a stable `key`** for anything that can repeat. A repeated key replaces the earlier entry and restarts its timer instead of stacking.
- Default duration is 10 seconds; override with `options.duration`.
- `type` is `NotificationType.Basic` (title and body) or `NotificationType.Custom` (JSX). Narrow with the guards in `types/guards`, not casts.
- `onClick` renders the body as a button; do not put interactive elements inside such a notification.

## Design tokens

Shared values are CSS custom properties on `:root`. Colour roles and the structure tokens a theme may change live in `src/themes/classic.css` (Classic's values, the default). Other palettes (`palette-volt.css` for Aurora, `palette-prism.css` for Aurora Prism) override only what differs, imported from `themes/index.css`, and register in `models/theme.ts` and `public/theme-boot.js`. Their selectors include `[data-theme-preview]` so the Appearance swatches can render any palette. Spacing, layout, motion, type and stacking live in `src/global.css`. Stylesheets use `var(--token)`, not literals.

- Colour: pick the token by role, never by how it looks in Classic. Colours are written with `light-dark()`, so there is no dark-mode block. The production build lowers it to `--lightningcss-light`/`--lightningcss-dark` switches, which `themes/index.css` flips from `data-scheme`; the theme e2e spec checks both against the production preview.
  - Page and surfaces: `--color-background` (the page also paints `--background-decoration`), `--color-surface` (may be translucent), `--color-surface-opaque` (anything that must hide what's behind it: sticky headers, the app bar, rings around overlapping avatars), `--color-surface-sunken`, `--color-field`, `--color-overlay-surface` (dialogs, popovers).
  - Text: `--color-text`, `--color-text-muted`, `--color-text-accent`, and `--color-link` for links, text buttons and icon buttons.
  - Accent: `--color-accent` with `--color-on-accent` is a fill or icon colour (add button, primary button), never text on the background or a surface. Text on a user-chosen colour (calendar chips, avatars) comes from `readableTextColor` in `utils/styles`, not a token, because no single colour reads on every choice. `--color-structure` draws control borders.
  - State: `--color-done`/`--color-on-done` and `--color-check-border` for checks; `--color-selected`/`--color-on-selected` for the selected day, view or tab; `--color-selected-soft` for tinted selected states; `--color-hover`, `--color-highlight`, `--color-now`, and `--color-control-accent` for native checkboxes and radios (`auto` in Classic).
  - Feedback: `--color-danger`/`--color-on-danger`, `--color-error-{surface,border,text}`, `--color-reward-{surface,text}`, `--color-toast-{surface,text,action,muted}` (a toast sets `--color-link` to its action colour).
  - Navigation: `--color-nav-{surface,text,active}`. People: `--color-member-{1..6}` and `--color-on-member-{1..6}` for Avatar fallbacks. Also `--color-focus`, `--color-border`, `--color-border-subtle`, `--color-shadow`, `--color-calendar-mark`, and the hero, progress, glass-edge and selected-edge tokens.
- Spacing: `--space-N`, where N is a multiple of 0.25rem (`--space-4` is 1rem). Layout: `--layout-max-width`, `--card-max-width`, `--measure-prose`, `--toast-width`, `--page-gutter`.
- Surfaces: `--card-padding`, `--card-{background,border,shadow}`, `--shadow-raised`, and shorthand borders `--border-default`, `--border-subtle`, `--border-control`, `--border-error`. Radii by role: `--radius-{card,control,button,field,dialog,sheet,toast,popover,chip,check,event}`. List and row tokens (`--list-*`, `--row-divider`, `--row-min-height`), the section-label type tokens and `--done-text-decoration` are in `themes/classic.css`.
- Controls: `--control-padding`, `--control-padding-sm`, `--opacity-disabled`, `--focus-ring`, `--focus-ring-offset`. A new button or input uses these so controls stay uniform.
- Type: `--font-size-xs`, `--font-size-sm`, `--font-size-md`, `--font-size-lg` (sm and up are responsive `clamp()` values), `--font-weight-{semibold,bold}`, `--line-height-{tight,base}`, `--letter-spacing-caps`. Name new scales `--font-{property}-{size}`. Do not use literal font sizes.
- Stacking: `--z-skip-link`, `--z-toast`. Add a named layer instead of a bare `z-index` number.
- Loading: `--color-skeleton`, `--color-skeleton-highlight` (mixed from `currentColor`, so skeletons suit any surface), `--duration-skeleton`. Animations stop under `prefers-reduced-motion`.
- **Use an existing token before adding one.** Add a token when a value appears in two or more places, is clearly part of the palette, or belongs to a group that is likely to be reused (all buttons share padding, borders, disabled state); one-off values may stay literal in their own module.
- Name tokens by role (`--color-border`), not by value (`--grey-300`). Add a colour or theme-dependent token to `themes/classic.css`, and any other token to `global.css`; literal colours appear in no other file.
- `index.html` and `manifest.webmanifest` cannot read CSS variables; keep their `theme-color` and `background_color` in step with Classic's `--color-accent` and `--color-background`.
- **A surface panel is `Card`** (`content/Card`, a `section` by default, `as="div"` otherwise). It owns the background, border, radius and padding; pass a `className` for layout only (width, outer margin, responsive overrides). Do not redeclare those surface properties in a component module. Its styles use `:where()` so the consumer's class always wins. When loading or tabs change the size of a mounted card, use `animateHeight` and keep the card outside its loading boundary. The animation respects reduced motion.
- **A page whose content sits in one card uses `PageCard`** (`content/PageCard`): the `Card`, labelled by its `PageTitle`. The feature component renders it outside its loading boundary, so the title stays while content loads, and passes a `className` for the page's width and responsive overrides. `PageCard` animates changes to its content height (including loading and tab changes) and skips the animation for reduced motion.
- **Use `actions/Button` for standard text actions.** Choose a `variant` for the appearance and use `compact` for smaller padding without reducing the touch target. Keep placement in the caller's `className`. `SubmitButton` wraps it for form submission; `IconButton` and `AddButton` handle icon-only and floating actions; `IconButton` takes `variant="quiet"` (no border or fill, for buttons repeated on every row) or `variant="primary"`.
- **Share rule sets between related components with CSS Modules `composes`** from the owning component's module (`MyTodosCard` composes `.card` and `.list` from `Todos`) instead of copying them.
- **Combine class names with `classes()`** (`utils/styles/classes`), which drops falsy values: `classes(styles.dialog, wide && styles.wide, className)`. Enforced: ESLint flags a template literal or `.join()` in `className`.
