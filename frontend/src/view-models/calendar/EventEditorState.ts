import type { CalendarEventOccurrence } from "../../models";

/** What the event editor is showing. */
export type EventEditorState =
  | { mode: "closed" }
  | { mode: "create"; date: string }
  | { mode: "edit"; occurrence: CalendarEventOccurrence };
