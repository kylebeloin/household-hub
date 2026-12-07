import type {
  CalendarEventService,
  CalendarService,
} from "../../services/calendar";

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
