# Household Hub

## Goal

A self-hosted hub that keeps one household in sync: what's happening (calendar),
what needs doing (to-dos and chores), and what to buy (groceries). It is used
from two places, with the same accounts and data:

- **Phones** use an installable PWA (iPhone included).
- **A shared wall or counter screen** runs the kiosk dashboard.

The eventual app should support:

- A shared family calendar with recurring events and reminders
- Assigned recurring chores, completion history, points and rewards
- A shared grocery list
- A large-screen kiosk/dashboard and interactive mobile UI
- A photo screensaver
- iPhone users, so the web app must be a PWA
- Future Google Calendar and iCloud calendar imports

The target data model is in [erd.md](erd.md). Gaps and their estimated effort
are in [ROADMAP.md](ROADMAP.md).

## Available features

### Accounts and household

- Email and password sign-in using a signed session cookie. Failed sign-ins
  are rate limited per IP.
- No self-service sign-up. An admin creates accounts with a CLI
  (`npm run user:create`).
- An admin without a household can create one. The owner or an admin can
  manage ordinary members and reset their passwords; only admins can manage
  admin accounts and roles or delete a household.
- Roles are `admin` and `member`.
- Each user can set a personal color and timezone, change their password, and
  revoke all their sessions in Settings. A server operator can reset passwords
  through the CLI if needed.

### Calendar (`/calendar`)

- Multiple household calendars, each shared or owned by one member, with a
  name and color. Each user can hide calendars just for themselves.
- Month, week/day time grid and agenda views. The agenda starts today. Pick a
  day in the week strip to see two weeks from that date, or use **Today**
  to return. A multi-day event appears once in the list with its full date span.
  Rows are grouped by day, with attendee avatars and repeat and read-only
  indicators. A dot identifies calendars other than the event form's default
  (the first writable calendar). Tap an event for the full details.
- Weekday headings sit directly on the page above the calendar content.
  A filled circle marks the selected date and a ring marks today when it
  isn't selected. Date strips and compact Month show up to three dots per
  date, one per visible event in its calendar color, including continuing events.
  Day and Agenda share a selectable week strip. Tap a date in the three-day
  grid (a full week on wide screens) to open Day. The dates and spanning
  all-day and overnight events stay visible as the hours scroll. Tap an
  empty time to start an event at the nearest preceding half hour.
- Compact Month shows only the weeks needed. Tap a date to see all its
  visible events below the grid. The
  add button and other views use that date. On wide screens, select events
  directly from the six-week grid or use a day number to add an event.
- Timed and all-day events with location, timezone and attendees.
- Quick create and a full event editor.
- When creating an event, changing a date or time that would make the range
  invalid moves the opposite endpoint one hour away for timed events, or to the
  same date for all-day events.
- Recurring events use a supported RRULE subset. You can edit or delete one
  occurrence, this and following occurrences, or the whole series.
- Calendars can be marked read-only. The API rejects writes to them and the
  UI marks them, which prepares for imports.

### To-dos (`/todos`)

- One shared household list. Items can be assigned to a member, completed,
  reopened and deleted.
- A "Mine" view, and a "My to-dos" card on the home screen.

### Chores (`/chores`)

- Schedules can be `fixed` (RRULE), `after_completion` (every N days after
  it's done) or `once`.
- Assignment is either fixed (one member or anyone) or a rotation through an
  ordered subset of members.
- Each chore has at most one open occurrence. Missed days roll up into one
  overdue item. Occurrences can be completed, skipped or reopened, and each
  chore has a history.
- Each chore has a `points` value (0–1000) that is shown on due chores. No
  points are awarded yet; see [ROADMAP.md](ROADMAP.md).

### Groceries (`/groceries`)

- Lists are one-off trips. An optional tag groups similar trips. A new list can
  start from an earlier one, with its items copied unchecked.
- Items have a name, quantity and category, and record who checked them off.
  Completing a list makes it read-only.

### Home and kiosk

- **Home (`/`)**: a "Today" checklist that merges open to-dos, due chores and
  items done today. Checking an item completes it through its own service.
- **Kiosk (`/kiosk`)**: a large-screen dashboard with an agenda, tasks,
  chores and groceries, plus a quick-add button. Tapping a member filters the
  screen to their day. The kiosk uses a normal user session; device pairing is
  not implemented.

### Platform

- PWA manifest, icons and a production-only service worker. It provides an
  installable shell, with no offline data and no push.
- Docker or Podman dev stack, VS Code full-stack debugging, and seed data
  (`npm run seed`).
- Self-hosted production stack with Caddy and automatic HTTPS
  (`compose.prod.yaml`).
