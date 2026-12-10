import type {
  CalendarEventService,
  CalendarService,
  CalendarSubscriptionService,
} from "../../services/calendar";

export type ICalendarSubscriptionService = Pick<
  CalendarSubscriptionService,
  "list" | "create" | "sync" | "setAttendees"
>;

export type ICalendarService = Pick<
  CalendarService,
  "list" | "create" | "update" | "delete"
>;

export type ICalendarEventService = Pick<
  CalendarEventService,
  | "list"
  | "get"
  | "create"
  | "replace"
  | "delete"
  | "updateOccurrence"
  | "cancelOccurrence"
  | "replaceFollowing"
  | "deleteFollowing"
>;
