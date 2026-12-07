import type { CalendarEventOccurrence } from "../../models";

/** What the event editor is showing. */
export type EventEditorState =
  | { mode: "closed" }
  | { mode: "create"; date: string; time?: string }
  | { mode: "edit"; occurrence: CalendarEventOccurrence };
