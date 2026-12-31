# Target domain model

This ERD describes the planned product, not the current database schema. The
current schema includes households, users, user settings, to-do lists and
items, calendars, recurring events with exceptions, event attendees, per-user
calendar preferences, grocery lists and items, and chores with rotation members
and occurrences; the remaining entities and relationships are future work. Messaging and
devices are included for context, not implementation in this POC.

Identifiers are UUIDs. Data belongs to a household either directly or through
its parent; future queries and constraints must enforce household isolation.
Event instants are stored in UTC (`timestamptz`) alongside an IANA timezone for
recurrence and display; all-day events store dates (`date`, exclusive end)
instead, read in the event's timezone. Points ledger entries are append-only: corrections
are new entries, never updates or deletes.

External calendars are initially read-only. A future integrations layer will
implement an explicit calendar-import port using provider-neutral calendar and
event data; the calendar domain will not depend on Google or Apple SDKs or
models. Provider credentials and sync details remain in the integrations layer.

To-dos, chores and grocery lists are independent: none references another, and
each owns its completion state. A combined "what needs doing" view is composed
by the frontend from the three, and completes each through its own service.

A grocery list is a one-off trip: completing it makes it read-only, and a new
list can be copied from an earlier one (items copied unchecked). An optional,
lower-cased tag groups trips of the same kind for search and "start from last".

A chore keeps at most one open occurrence. Completing or skipping it generates
the next one (from the RRULE for `fixed`, from the completion date for
`after_completion`), so missed days roll into one overdue occurrence. A
rotating chore takes turns through an ordered subset of members. An occurrence
is shown only once it is due (today or overdue, in the household's zone);
chores do not appear on the calendar.

```mermaid
erDiagram
  HOUSEHOLD ||--o{ USER : has
  HOUSEHOLD ||--o{ DEVICE : pairs
  HOUSEHOLD ||--o{ CALENDAR : owns
  HOUSEHOLD ||--o{ CHORE : has
  HOUSEHOLD ||--|{ TODO_LIST : owns
  TODO_LIST ||--o{ TODO_ITEM : contains
  USER |o--o{ TODO_ITEM : "assigned to"
  USER ||--o{ TODO_ITEM : creates
  USER |o--o{ TODO_ITEM : completes
  HOUSEHOLD ||--o{ GROCERY_LIST : has
  HOUSEHOLD ||--o{ PHOTO : has
  HOUSEHOLD ||--o{ MESSAGE : has
  HOUSEHOLD ||--o{ REWARD : offers
  USER ||--o| USER_SETTINGS : has
  USER ||--o{ PUSH_SUBSCRIPTION : registers
  USER ||--o{ NOTIFICATION_PREFERENCE : sets
  USER ||--o{ CALENDAR : "owns (optional)"
  USER ||--o{ USER_CALENDAR_PREFERENCE : sets
  CALENDAR ||--o{ USER_CALENDAR_PREFERENCE : "configured by"
  CALENDAR ||--o{ EVENT : contains
  EVENT ||--o{ EVENT_EXCEPTION : overrides
  EVENT ||--o{ EVENT_ATTENDEE : includes
  USER ||--o{ EVENT_ATTENDEE : attends
  EVENT ||--o{ REMINDER : triggers
  CHORE ||--o{ REMINDER : triggers
  REMINDER ||--o{ NOTIFICATION_OUTBOX : emits
  CHORE ||--o{ CHORE_OCCURRENCE : generates
  CHORE ||--o{ CHORE_ROTATION_MEMBER : "rotates through"
  USER ||--o{ CHORE_ROTATION_MEMBER : "takes turns"
  USER |o--o{ CHORE : "always assigned"
  USER |o--o{ CHORE_OCCURRENCE : "assigned to"
  USER |o--o{ CHORE_OCCURRENCE : resolves
  CHORE_OCCURRENCE ||--o| POINTS_LEDGER : awards
  USER ||--o{ POINTS_LEDGER : earns
  REWARD ||--o{ REWARD_REDEMPTION : redeemed
  USER ||--o{ REWARD_REDEMPTION : redeems
  REWARD_REDEMPTION ||--o| POINTS_LEDGER : spends
  GROCERY_LIST ||--o{ GROCERY_ITEM : contains
  USER ||--o{ GROCERY_LIST : creates
  USER |o--o{ GROCERY_LIST : completes
  USER |o--o{ GROCERY_ITEM : checks
  USER ||--o{ MESSAGE : sends
  USER ||--o{ EXTERNAL_ACCOUNT : links
  EXTERNAL_ACCOUNT ||--o{ EXTERNAL_CALENDAR_LINK : syncs
  CALENDAR ||--o| EXTERNAL_CALENDAR_LINK : "mirrors"
  EVENT ||--o| EXTERNAL_EVENT_MAP : "maps to"

  HOUSEHOLD { uuid id PK
    string name
    string timezone
    uuid owner_user_id FK "nullable" }
  USER { uuid id PK
    uuid household_id FK
    string email UK
    string password_hash
    string display_name
    string role }
  USER_SETTINGS { uuid user_id PK, FK
    string color "nullable"
    string timezone "nullable"
    string avatar_blob_key "nullable"
    string avatar_content_type "nullable" }
  TODO_LIST { uuid id PK
    uuid household_id FK
    string name "unique per household, ignoring case"
    boolean is_default "one General list per household"
    timestamptz created_at
    timestamptz updated_at }
  TODO_ITEM { uuid id PK
    uuid list_id FK
    string title "trimmed, 1-200 characters"
    uuid assignee_user_id FK "nullable"
    uuid created_by FK
    timestamptz due_at "nullable deadline"
    timestamptz completed_at "nullable, paired with completed_by"
    uuid completed_by FK "nullable"
    timestamptz created_at
    timestamptz updated_at }
  DEVICE { uuid id PK
    uuid household_id FK
    string token_hash
    string kind "kiosk"
    timestamptz last_seen_at }
  CALENDAR { uuid id PK
    uuid household_id FK
    uuid owner_user_id FK "nullable"
    string name
    string color
    string source "local|external"
    bool read_only }
  EVENT { uuid id PK
    uuid calendar_id FK
    string title
    string location "nullable"
    bool all_day
    timestamptz starts_at "timed only"
    timestamptz ends_at "timed only"
    date start_date "all-day only"
    date end_date "all-day only, exclusive"
    string timezone
    uuid created_by FK "nullable"
    string rrule "nullable"
    timestamptz recurrence_until "nullable" }
  USER_CALENDAR_PREFERENCE { uuid user_id PK, FK
    uuid calendar_id PK, FK
    bool hidden }
  EVENT_EXCEPTION { uuid id PK
    uuid event_id FK
    timestamptz original_start
    bool cancelled
    jsonb overrides }
  EVENT_ATTENDEE { uuid event_id PK
    uuid user_id PK }
  REMINDER { uuid id PK
    string target_type "event|chore"
    uuid target_id
    int offset_minutes
    uuid user_id FK }
  NOTIFICATION_OUTBOX { uuid id PK
    uuid reminder_id FK
    timestamptz fire_at
    timestamptz sent_at "nullable"
    string status }
  PUSH_SUBSCRIPTION { uuid id PK
    uuid user_id FK
    string endpoint UK
    string p256dh
    string auth }
  NOTIFICATION_PREFERENCE { uuid user_id PK
    string category PK
    bool enabled }
  CHORE { uuid id PK
    uuid household_id FK
    string title "trimmed, 1-200 characters"
    int points "0-1000"
    string schedule "fixed|after_completion|once"
    string rrule "fixed only"
    int interval_days "after_completion only, 1-365"
    date starts_on "in the household timezone"
    string assignment "fixed|rotate"
    uuid assignee_user_id FK "fixed only, nullable = anyone"
    uuid created_by FK
    timestamptz archived_at "nullable"
    timestamptz created_at
    timestamptz updated_at }
  CHORE_ROTATION_MEMBER { uuid chore_id PK, FK
    uuid user_id PK, FK
    int position UK "per chore, turn order" }
  CHORE_OCCURRENCE { uuid id PK
    uuid chore_id FK
    uuid assignee_user_id FK "nullable"
    date due_date
    string status "open|done|skipped, one open per chore"
    timestamptz resolved_at "set unless open, paired with resolved_by"
    uuid resolved_by FK "nullable"
    timestamptz created_at
    timestamptz updated_at }
  POINTS_LEDGER { uuid id PK
    uuid user_id FK
    int delta
    string reason
    uuid chore_occurrence_id FK "nullable"
    uuid redemption_id FK "nullable"
    timestamptz created_at }
  REWARD { uuid id PK
    uuid household_id FK
    string title
    int cost
    bool active }
  REWARD_REDEMPTION { uuid id PK
    uuid reward_id FK
    uuid user_id FK
    string status "requested|approved|rejected"
    timestamptz decided_at }
  GROCERY_LIST { uuid id PK
    uuid household_id FK
    string name "trimmed, 1-100 characters"
    string tag "nullable, lower-cased, 1-40 characters"
    uuid created_by FK
    timestamptz completed_at "nullable, paired with completed_by"
    uuid completed_by FK "nullable"
    timestamptz created_at
    timestamptz updated_at }
  GROCERY_ITEM { uuid id PK
    uuid list_id FK
    string name "trimmed, 1-100 characters"
    string quantity "nullable"
    string category "nullable"
    uuid added_by FK
    timestamptz checked_at "nullable, paired with checked_by"
    uuid checked_by FK "nullable"
    timestamptz created_at
    timestamptz updated_at }
  PHOTO { uuid id PK
    uuid household_id FK
    string blob_key
    uuid uploaded_by FK
    timestamptz taken_at
    int width
    int height
    bool in_slideshow }
  MESSAGE { uuid id PK
    uuid household_id FK
    uuid sender_id FK
    text body
    timestamptz sent_at }
  EXTERNAL_ACCOUNT { uuid id PK
    uuid user_id FK
    string provider "google|icloud|ics"
    string external_user_id
    bytea encrypted_credentials
    string status }
  EXTERNAL_CALENDAR_LINK { uuid id PK
    uuid external_account_id FK
    uuid calendar_id FK
    string remote_calendar_id
    string sync_token "nullable"
    timestamptz last_synced_at
    timestamptz channel_expires_at "nullable" }
  EXTERNAL_EVENT_MAP { uuid event_id PK
    uuid link_id FK
    string remote_event_id
    string remote_etag }
```
