# Design work handoff

Status as of 2 January 2027. This is the active design-work handoff, not a
replacement for the product tasks in [`tasks/`](../tasks/) or the
[product roadmap](../ROADMAP.md).

## Direction and constraints

- Use the [mobile directions](references/household-hub-mobile-directions.html)
  and [screen boards](references/household-hub-screens.html) as references,
  not a literal specification. The user has made subsequent design decisions.
- Aurora and Aurora Prism share one layout. Classic and the separate layout
  family were removed; do not reintroduce theme-specific markup.
- Migrate shared components first and check their effects across pages. Keep
  `TextField` and `MemberChip` central; avoid a new component for each visual
  variation or optional compact-style branches.
- Preserve existing modal and popover behavior, accessibility, animations,
  keyboard interaction, validation and touch targets. Be economical with
  vertical space.
- The user asked to settle the visual output **before rewriting tests or
  updating screenshots**. Existing tests can be run, but defer full e2e runs,
  test rewrites and snapshot updates until the design is settled.

## In flight: forms and menus

The shared migration is implemented but **awaits visual review and approval**.
The [event editor](../frontend/src/components/calendar/EventForm/index.tsx)
established the direction: grouped surfaces, inline labels and right-aligned
values, helpful icons, a bold editable title, switches, avatar choices and
compact nested recurrence fields. Timed fields use `datetime-local` where
appropriate; the visible display opens a native picker where supported.

This direction has been carried into calendar details and management, to-dos,
chores, groceries, household and settings forms. Notable shared work includes
`FormGroup`/`FormRow`, `TitleField` built on `TextField`, `MemberChip`,
`DateTimeInput`, and compact `SegmentedControl` choices for two or three
non-boolean options. The to-do form has a single optional date-time deadline,
single-assignee avatars, and a compact list picker with inline creation.
Calendar and to-do filters and the to-do list manager were also refreshed.

### Next actions

1. **Fix and review calendar management.** A browser review showed scrolled
   content overlapping the sticky modal header. The manager also renders all
   calendar forms expanded and repeats names, making it long. Investigate the
   shared [modal](../frontend/src/components/overlays/Modal/styles.module.css)
   and [calendar manager](../frontend/src/components/calendar/CalendarManager/index.tsx);
   preserve existing editing, deletion confirmation and subscription behavior.
   The compact management presentation is a design decision, not an approved
   implementation.
2. **Review the remaining forms with the user**, including event
   create/edit/detail/delete and recurrence; calendar management; to-do
   create/edit/list picker and filters; chore scheduling and assignment;
   grocery forms and quick add; household, settings and sign-in. Check long
   labels, former or deleted options, errors, focus, disabled states and narrow
   screens. Do not save preview data.
3. **Verify on the target iPad**, especially `date` and `datetime-local`
   pickers, `showPicker()` fallback, on-screen keyboard, focus, scrolling and
   touch targets. Desktop Chromium checks are not a substitute.
4. Once the output is approved, add or revise focused interaction coverage
   and review visual baselines. Include deadline clearing and partial entry,
   recurrence, avatar single/multi-selection, list creation and unavailable
   selections, filters, menus and modal scrolling. Inspect screenshots before
   updating baselines; do not make unrelated visual changes acceptable by
   blindly refreshing them.

## Completed foundation

- **B4:** To-do row text opens an editor; secondary actions use a row menu,
  and destructive actions require confirmation.
- **B6:** Calendar agenda navigation and presentation were implemented,
  including the week strip, compact headings, conditional Today action,
  multi-day spans and non-default calendar identification.
- **A5–A10 foundation:** Aurora structure and navigation, calendar toolbar,
  agenda, Day/multi-day grids and Month were redesigned. Shared date
  components, event dots, date states, and view transitions were added. The
  single-day heading now includes a to-do due link and a weather placeholder;
  the placeholder is not a weather integration.
- **A10.10–11:** Today/filter affordances and the animated calendar view
  selector were refined.
- **A12.1–5:** Shared navigation tabs, list surfaces, spacing, typography and
  action hierarchy were standardized. The user chose the navigation pill for
  shared tabs; the calendar selector remains understated.
- Design references, including the archive, app-icon drafts and day-header
  options, now live in [`design/references/`](references/).

The A5–A12 identifiers were introduced during this design work; they are not
the original handoff's task numbers. Some original theme-branch assumptions,
including preserving Classic, were superseded by later user decisions.

## Planned or proposed follow-ups

- **A10.7 — event styling:** review calendar colour, radii, recurrence and
  read-only indicators across Agenda, timeline and Month, adapting to each
  view's available space rather than forcing identical layouts.
- **A10.8 — date and time presentation:** review consistency by context,
  while preserving later user decisions on the single-day heading and forms.
- **A10.9 — timeline polish:** the all-day header was addressed; reassess
  the current-time line and column spacing before proposing changes.
- **A10.12 — responsive toolbar:** a compact mobile/single-row desktop
  arrangement was proposed but work shifted to view transitions. Reassess
  against the current toolbar rather than assuming the old proposal applies.
- **A11 — next-event hero and member treatments:** not yet undertaken as a
  dedicated task. Revisit the reference with the user; keep the shared layout.
- **B5 — recent grocery chips:** rapid entry is in place, but suggestions from
  prior trips remain blocked on suitable backend data. The earlier proposed
  endpoint was `GET /api/grocery-lists/recent-items?excludeListId={id}&limit=6`,
  returning distinct recent names and their latest quantity/category while
  excluding the current list. Confirm the contract before implementation;
  do not fetch every past list from the client.

Other product work is tracked separately: [to-do personal shortcuts and open
decisions](../tasks/01-todo-lists-and-due-dates.md),
[offline and weak-network work](../tasks/02-offline-and-weak-network.md), and
[notifications](../tasks/03-notifications.md). Those documents may need a
fresh code audit before their status is treated as current.

## Verification state

- The working tree was clean before this handoff was written; the latest
  reference move was committed as `d439886`.
- `npm run check` passed after the reference move. The existing frontend suite
  last passed 915 tests before the final list-picker adjustment; the picker was
  subsequently checked in a 320px browser and `npm run check` passed.
- No new form tests or visual baselines were written for the unsettled design.
  Earlier e2e runs recorded failures, including six reproduced before some
  later changes; their current status is **not verified**. Do not treat those
  older results as a current full-suite pass or failure.
- Follow [AGENTS.md](../AGENTS.md) and the applicable instruction files.
  Run `npm run format` followed by `npm run check` for future changes, and use
  focused tests appropriate to the approved state.
