import type { CalendarEventOccurrence } from "../../models";
import type { OverlayAnchor } from "../../utils/overlay";

/** Fields carried from quick create into the full form. */
export interface IEventPrefill {
  title: string;
  calendarId: string;
}

/**
 * Which event overlay is open. Only one is open at a time, since opening a
 * modal dialog closes any open popover.
 */
export type EventEditorState =
  | { mode: "closed" }
  /** A tapped event's details, beside it. */
  | {
      mode: "summary";
      occurrence: CalendarEventOccurrence;
      anchor: OverlayAnchor;
    }
  /** A title-only form beside a tapped slot or day. */
  | { mode: "quick"; date: string; time?: string; anchor: OverlayAnchor }
  /** The full form for a new event. */
  | { mode: "create"; date: string; time?: string; prefill?: IEventPrefill }
  /** The full form for an existing occurrence. */
  | { mode: "edit"; occurrence: CalendarEventOccurrence }
  | { mode: "delete"; occurrence: CalendarEventOccurrence };
