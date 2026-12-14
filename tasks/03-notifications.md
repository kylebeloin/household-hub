# Notifications

Status: scoping. Planned third, after to-dos and offline work.

## Direction

- Support push notifications on phones and tablets, an in-app notification
  center, and a kiosk display.
- Prioritize assignments and upcoming or overdue to-dos and chores.
- Notify the assignee automatically on assignment, except when someone
  assigns an item to themselves. Watchers can subscribe separately.
- Let users watch items and lists. Initial watchable actions are assignment or
  reassignment, completion or reopening, due or overdue reminders, and adding
  an item to a list.
- Have the item creator configure reminders using timing presets and an
  overdue reminder, including configurable overdue repetition.
- Send reminders to the assignee and anyone watching reminders by default.
- Deliver each event once per recipient per enabled channel, even when
  assignment, item watches, list watches, or offline retries overlap.
- Suppress watch notifications for actions the recipient performed. This
  does not suppress scheduled reminders.
- Support push opt-in. Each recipient chooses which event types appear in
  their inbox independently of their push preferences.
- Show only explicitly household-wide notifications on the kiosk.
- Defer priority and in-app quiet hours. Use device settings to silence push
  notifications for now.
- Shape the notification mechanism so later features can use it. Explore a
  reusable decorator or similar pattern around a controller or service method;
  the design is not decided.

## Open questions

- What presets and overdue repetition options should be available? Can
  recipients override reminder timing or opt out?
- Who can classify a notification as household-wide, and how?
- How do inbox read state, push delivery, and retries interact?
- What subset belongs in the first release?
