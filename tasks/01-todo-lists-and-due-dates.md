# To-do lists and due dates

Status: in progress. The default list, household list management, browsing and
choosing or changing a to-do's list, and optional deadlines (sections 5 and 6)
are in place. Personal shortcuts remain.

## 1. Establish the default list and support multiple lists

- Each to-do belongs to exactly one named list. Lists replace categories.
- Every household has one always-available, fixed-name default list that
  cannot be renamed or removed. Preserve existing items, assignments and
  completion history in that list. Existing items start without deadlines.
- Creating a to-do without specifying a list still works and uses the default.
- All household members can see all their household's lists. Members cannot
  access or move items into another household's lists.

## 2. Manage household lists

- Any household member can create, rename or remove a non-default list.
- `POST /api/todos/lists` accepts a name (1-200 characters after trimming)
  and returns the new non-default list with status 201. Names are unique
  within a household ignoring case, including the reserved default name
  General. Conflicts return 409 with code `TODO_LIST_NAME_TAKEN`.
  PostgreSQL's database collation determines Unicode case comparisons; use
  PostgreSQL tests as the authority, since the in-memory mock may differ.
- `PATCH /api/todos/lists/:id` accepts the same name rules and returns the
  renamed list with status 200. Case-only changes are allowed. Renaming
  General returns 409 (`DEFAULT_TODO_LIST`); missing or other-household
  lists return 404.
- `DELETE /api/todos/lists/:id` moves all items to General and removes the
  list in one transaction, returning 204. General returns 409; missing or
  other-household lists return 404.
- Before removal, explain that all items will move to the default list.
  Cancelling changes nothing. Confirming moves open and completed items
  without losing their history, then removes the list. A failed removal
  must not leave items partially moved.

## 3. Choose and change a to-do's list

- `POST /api/todos` accepts an optional `listId`; omitting it uses General.
  `PATCH /api/todos/:id` accepts `listId` to move an item. A missing or
  other-household list returns 404.
- Start with the open list, otherwise the household default. Allow switching
  lists or creating one inline without losing the draft.
- Editing can move an item without changing its identity, assignee, deadline
  or completion history.
- Keep one optional assignee. Any household member qualifies, even if they
  have not joined the list. Preserve current assignment defaults.

## 4. Browse lists and add personal shortcuts

- Support grouping and filtering by list alongside Mine/Everyone and
  Open/Done. All lists groups matching to-dos by list; selecting a list
  narrows the view and makes it the initial selection for new to-dos.
  Preserve the existing 24-hour completed-item view.
- Members join and leave lists for themselves. Joining adds a personal
  shortcut to the full list, including other people's and unassigned items.
  Leaving removes the shortcut, not access or assignments.
- Joining does not subscribe anyone to notifications or change which items
  appear in their personal checklist. It still shows their own and unassigned
  tasks. The home to-do summary still shows their own open items.

## 5. Add optional deadlines

- Allow adding, editing and clearing a deadline. Require both date and time
  when set; an undated to-do remains valid.
- Show the viewer's configured time zone, falling back to the household zone.
  A deadline represents the same instant for everyone. For example, 6 pm in
  New York and 5 pm in Chicago on the same winter day become overdue together.
- Only open items past their deadline are overdue. Completing one clears the
  indicator; reopening it after its deadline restores it.

## 6. Surface deadlines and sort to-dos

- On the to-do page, default to earliest deadline first, undated items last.
  Apply that ordering within each list when grouped. Future deadlines never
  hide otherwise visible items.
- Show deadlines and clearly distinguish overdue items on the to-do page,
  personal checklist, home to-do summary and kiosk. Include visible overdue
  to-dos in the kiosk's overdue count.
- Keep completed items below open items where both appear together. Preserve
  completion, reopening and existing member filters.

## Sequencing and boundaries

Start with task 1. List selection and shortcuts can follow list management.
Deadline editing can proceed independently of the list UI; deadline display
and sorting depend on task 5.

[Offline work](02-offline-and-weak-network.md) will handle cached lists and
queued creation. [Notifications](03-notifications.md) will handle watches,
assignment and completion events, and reminders. Neither is required here.

## Remaining decisions

- Where should personal shortcuts live, and should they show an open
  unassigned count? Are list colors needed?
- How should the picker handle skipped or repeated local times during
  daylight-saving changes? Which zone should the shared kiosk display?
- Should dated to-dos and chores interleave on mixed checklists or keep
  chores first?
