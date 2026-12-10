# Roadmap and feature gaps

An audit of what is missing compared with the goals in [PROJECT.md](PROJECT.md)
and the target model in [erd.md](erd.md). Sizes assume one developer who
knows the codebase.

| Size | Rough effort |
| ---- | ------------ |
| S    | 1–2 days     |
| M    | 3–5 days     |
| L    | 1–2 weeks    |
| XL   | 2+ weeks     |

## Shared prerequisites

Several features below depend on infrastructure that doesn't exist yet. Build
each piece once.

| Prerequisite         | Current state                                                                                                                            | Needed by                                                       | Size |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ---- |
| Background jobs      | Done. A `worker` service runs a Postgres-backed queue (`services/job`) with retries, schedules and a daily prune job.                     | Calendar sync, reminders and push                               | M    |
| Secret encryption    | Done. `SecretBox` seals secrets with AES-256-GCM using `CREDENTIALS_KEY`.                                                                 | `EXTERNAL_ACCOUNT.encrypted_credentials` (feed URLs, OAuth tokens) | S    |
| Blob storage         | None. `user_settings.avatar_blob_key` exists but is unused.                                                                              | Avatars and photos                                              | M    |
| Live updates         | None. Each client caches its own data, so the kiosk does not see changes made on phones until it reloads.                                 | Kiosk, messages, shared lists                                   | M    |
| Kiosk identity       | The kiosk uses a normal user session. Tapping a member only filters the screen, so completions are recorded under the signed-in user.     | Gamification and device pairing                                 | M    |

The background jobs are best run as a separate `worker` Compose service, using
the same image with a different entry point and Postgres
`SELECT … FOR UPDATE SKIP LOCKED` as the queue. Running jobs inside the API
process (with `setInterval`) is not recommended. It breaks if more than one
API replica runs, and `tsx watch` restarts the API when source files change.

## 1. Calendar imports

### Status

Phase 1a (ICS subscription) is done: `calendar_subscriptions` and
`events.remote_id` (migration 12), `IcsFeedReader` with `ical.js`,
`CalendarSubscriptionService`, `/api/calendar-subscriptions`, an hourly
`calendar.subscriptions.sync` job and the "Subscribe to a calendar" form.
Series are expanded into single occurrences from 30 days ago to a year ahead,
which sidesteps the RRULE and exception gaps below for feeds. It uses a
per-calendar table instead of the ERD's `EXTERNAL_*` tables, which still
fit OAuth providers (1b, 1c) better.

### What already exists for OAuth providers (unused)

- [backend/src/calendar](backend/src/calendar) defines `ICalendarImportPort`,
  `IImportedCalendar` and `IImportPage` for paged provider APIs. Nothing
  uses them yet; `IImportedEvent` is shared with the ICS reader.
- The `calendars.source` (`local | external`) and `calendars.read_only`
  columns. Event writes to read-only calendars are already rejected
  (`ReadOnlyCalendarError`), and the UI already shows a `ReadOnlyMark`.
- The backend already depends on `rrule`, and the event model handles
  RRULE-based series with exceptions.
- The ERD defines `EXTERNAL_ACCOUNT`, `EXTERNAL_CALENDAR_LINK` and
  `EXTERNAL_EVENT_MAP`, but none of them has a migration.

### Gaps in the port to fix first

- **All-day events.** `IImportedEvent` only has `startsAt`/`endsAt` strings,
  while all-day events are stored as `start_date` and an exclusive
  `end_date`. Use a separate timed or all-day variant, as the event model
  does.
- **Recurrence exceptions.** The port has no way to express cancelled
  instances (EXDATE) or moved or edited instances (RECURRENCE-ID). Without
  this, imported series show the wrong instances.
- **Incremental sync and deletions.** `IImportPage` has a `nextPageToken`
  but no `nextSyncToken`, and has no deleted or tombstone signal. Google's
  `syncToken` needs both.
- **Unsupported RRULEs.** Local events only accept a subset of RRULE
  (`recurrenceRuleSchema`). Imported rules outside that subset must either
  be expanded into individual instances or stored without the local
  validation.

### Phases

| Phase | Scope                                                                                                                                                                                                                                                                                                                                                                                                                | Size |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| 1a    | **ICS URL subscription.** This works for iCloud public calendars, Google's secret iCal address, school and sports calendars, and Outlook. It needs the port fixes above, the three external tables, an `IcsImportAdapter` using an ICS parser (`ical.js` or `node-ical`), and an `ImportService` that upserts by `remote_id` and deletes events that are no longer in the feed. Add a "Sync now" endpoint, a periodic job, a "Subscribe to calendar" form in `CalendarManager`, and a last-synced status or error. | L    |
| 1b    | **Google Calendar OAuth.** This needs an OAuth consent flow and callback, encrypted refresh tokens, `syncToken` incremental sync, and calendar selection. Push channels (`channel_expires_at`) need a public HTTPS URL, so poll instead behind a tunnel.                                                                                                                                                                | XL   |
| 1c    | **iCloud through CalDAV.** This uses an app-specific password and CalDAV `REPORT` with ctag/etag change detection. If read-only is enough, 1a covers most of the need.                                                                                                                                                                                                                                                | L    |
| 1d    | **Export (the reverse direction).** A per-user secret `.ics` feed of household calendars, so phones can subscribe from their native calendar app. Not in the ERD, but cheap and high value.                                                                                                                                                                                                                          | S–M  |

**Recommendation:** Do 1a and 1d first. Together they cover most of the
household need without OAuth app verification or storing provider tokens.
Total: **L, about 1.5–2 weeks** including the job runner. Google OAuth
(1b) adds about 2 weeks more.

## 2. Gamification (points and rewards)

### What already exists (unused)

- `chores.points` (0–1000) is editable in `ChoreDialog` and shown on
  `DueChoreItem` and in the seed data, but nothing is ever awarded.
- Occurrences record `resolved_by`, `resolved_at` and their status.
  `resolve` and `reopen` already run in a transaction, which is where ledger
  entries would be written.
- The ERD defines `POINTS_LEDGER` (append-only), `REWARD` and
  `REWARD_REDEMPTION`, but none of them has a migration.

### Decisions to make first

1. **Who earns the points?** Use the occurrence assignee if set, otherwise
   the person who resolved it. Today a kiosk completion records the kiosk's
   signed-in user, so if points go to the resolver, the kiosk account earns
   them all. This is the "Kiosk identity" prerequisite above.
2. **Point value.** Snapshot the chore's points value into the ledger entry
   when the chore is completed, so editing the chore later doesn't change
   past awards.
3. **Reopening a chore.** Reopening appends a reversing (negative) ledger
   entry rather than deleting the original. The ERD requires ledger entries
   to be append-only.
4. **Who approves rewards?** There is no parent or child role, only `admin`
   and `member`. Either let admins approve, or add a role or flag such as
   `can_approve_rewards`.

### Phases

| Phase | Scope                                                                                                                                                                                                                                                                                               | Size |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| 2a    | **Points ledger.** Add a migration and write entries inside the chore `resolve` and `reopen` transactions. Add `GET /api/points` for balances per member and recent entries. In the UI, show balances on `KioskPeople` avatars and in household members, and show "+5" feedback when a chore is checked off. | M    |
| 2b    | **Rewards.** Reward CRUD for owners and admins, plus redemption requests, approval and rejection. A spending ledger entry is written on approval, with the balance checked under a row lock so it can't be overspent. Add a Rewards page and an approval queue.                                       | M    |
| 2c    | **Engagement extras** (not in the ERD). Weekly leaderboard, streaks from consecutive `done` occurrences, and badges. All can be derived from existing data, so they need no new tables except for badges.                                                                                              | S–M  |
| 2d    | **Kiosk "who did it".** Ask which member did the chore on the kiosk (a tap or an optional PIN) and record that member as `resolved_by`. This needs a constrained device or session concept.                                                                                                          | M    |

**Total for 2a + 2b:** **M–L, about 1–1.5 weeks.** It is the cheapest of
the major features because all of the scheduling and completion logic
already exists.

## 3. Other gaps

### In the goals or ERD, not built

| Feature                                                     | Notes                                                                                                                                                                                                                                                                                                                       | Size |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| **Reminders and push notifications**                        | Needs the `REMINDER`, `NOTIFICATION_OUTBOX`, `PUSH_SUBSCRIPTION` and `NOTIFICATION_PREFERENCE` tables, VAPID keys with `web-push`, a `push` handler in `sw.js`, and the outbox worker. Reminders must be calculated per occurrence for recurring events and chores. On iOS, push only works when the app is installed to the home screen over HTTPS. | L–XL |
| **Photo screensaver**                                       | Needs blob storage, upload and resizing (`sharp`), EXIF `taken_at`, and an idle slideshow on the kiosk.                                                                                                                                                                                                                     | L    |
| **Avatars**                                                 | Columns already exist. Once blob storage exists, it only needs an upload endpoint, an image endpoint and a picker in Settings.                                                                                                                                                                                              | S    |
| **Kiosk device pairing** (`DEVICE`)                         | A pairing code that gives the kiosk a scoped, long-lived token instead of a user session. Also solves the kiosk-identity problem above.                                                                                                                                                                                     | M    |
| **Household messages** (`MESSAGE`)                          | A simple message board. Works with polling, and is better with live updates.                                                                                                                                                                                                                                                | S–M  |

### Not in the ERD, but obviously missing

| Feature                                 | Why                                                                                                                                                                                                  | Size |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| **Password change and reset**           | Members get temporary passwords but can't change them, according to the README. This is a security gap, so do it first.                                                                             | S    |
| **Member management**                   | Members can be added but not removed or changed (role, display name). Removed or departed members also need their rotations cleaned up.                                                             | S    |
| **Session revocation**                  | Sessions are stateless cookies, so "log out everywhere" or revoking a lost phone means rotating `SESSION_SECRET`, which signs out everyone. A session-version column on `users` is enough.          | S    |
| **Live updates**                        | Server-Sent Events from the API to invalidate the client cache. Makes the kiosk trustworthy without reloading.                                                                                       | M    |
| **Offline read and queued writes**      | The PWA shell does not work offline yet. Groceries in the store are the main use case.                                                                                                              | L    |
| **Meal planning**                       | Common in household hubs. Pairs naturally with "start a grocery list from this week's meals", but the ERD deliberately keeps lists independent.                                                    | M–L  |
| **Search**                              | No search across events, to-dos and grocery history. Only grocery tags exist.                                                                                                                        | S–M  |

## Suggested order

1. Password change and reset, member management, and session revocation (S
   each). These close account-security gaps before more people use the app.
2. Points ledger and rewards (2a, 2b). These are quick wins built on data
   that already exists.
3. Background jobs and secret encryption, then ICS subscription and export
   (1a, 1d).
4. Kiosk device pairing and kiosk "who did it" (2d).
5. Reminders and push notifications.
6. Blob storage, then avatars and the photo screensaver.
7. Google OAuth and iCloud CalDAV, only if ICS feeds turn out to be
   insufficient.
8. Quality-of-life work, in any order as demand appears: live updates (M,
   3–5 days; best before household messages), search (S–M, 2–4 days), meal
   planning (M–L, 1–1.5 weeks) and offline grocery use (L, 1–2 weeks).
