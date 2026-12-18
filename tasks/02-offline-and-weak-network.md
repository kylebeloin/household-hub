# Offline and weak-network performance

Status: scoping. Planned second, after to-do lists and due dates.

## Direction

- Prioritize iPhone and iPad, especially mobile.
- Let users open the app and view previously loaded data offline, including
  the calendar.
- Support creating to-dos when the device has the necessary saved context,
  completing to-dos and chores, and checking off and adding groceries offline.
- Show an offline banner and when data was last updated.
- Use queued operations with conflict checks as the working sync approach.
- Sync automatically, including in the background where the platform permits.
- Cache the initial agenda view's calendar range for offline use.
- If no data has previously been loaded on the device, show an offline message.
- Retain cached data until sign-out, a household change, or device/browser
  storage removal.
- Clear cached data on sign-out or a household change. If actions are pending
  on sign-out, offer a choice to cancel or discard them.
- Initially show sync status and issues in a separate menu item; it may later
  become part of notifications.
- Discard conflicting actions and explain what happened.
- If the session expires, keep changes pending and ask the same user to sign
  in again.
- On initial calendar loading, show controls and date sections immediately;
  show skeletons in the events section while events load.

## Open questions

- What other data should be available offline?
- What should happen to unsynced actions when the household changes?
- What background sync is actually available on the target iPhone and iPad
  versions, and how should users be informed when it is unavailable?
- How should the app detect conflicts, including completion versus reopening
  or deletion, and explain discarded actions?
- What data is needed to establish saved user, household, and list context
  for offline creation?
- Are additional quantitative loading and responsiveness targets needed?
- Are other offline actions in scope beyond the priorities above?
