import type { CalendarEvent } from "./CalendarEvent";
import type { ICalendarEventOccurrenceFields } from "./ICalendarEventOccurrenceFields";

/** One concrete occurrence of an event, with any override applied; `id` is the series id. */
export type CalendarEventOccurrence = CalendarEvent &
  ICalendarEventOccurrenceFields;
