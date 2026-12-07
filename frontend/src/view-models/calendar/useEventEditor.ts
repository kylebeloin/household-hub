import { useState } from "react";
import type { CalendarEventOccurrence } from "../../models";
import type { OverlayAnchor } from "../../utils/overlay";
import type { EventEditorState, IEventPrefill } from "./EventEditorState";

/** Which event overlay is open: summary, quick create, full form or delete. */
export function useEventEditor() {
  const [editor, setEditor] = useState<EventEditorState>({ mode: "closed" });
  return {
    editor,
    openCreate: (date: string) => setEditor({ mode: "create", date }),
    /** Quick create beside a tapped slot (with a time) or day (all-day). */
    openQuickCreate: (date: string, anchor: OverlayAnchor, time?: string) =>
      setEditor({ mode: "quick", date, time, anchor }),
    /** From quick create on to the full form, keeping what was typed. */
    moreOptions: (
      date: string,
      time: string | undefined,
      prefill: IEventPrefill,
    ) => setEditor({ mode: "create", date, time, prefill }),
    openSummary: (occurrence: CalendarEventOccurrence, anchor: OverlayAnchor) =>
      setEditor({ mode: "summary", occurrence, anchor }),
    openEdit: (occurrence: CalendarEventOccurrence) =>
      setEditor({ mode: "edit", occurrence }),
    openDelete: (occurrence: CalendarEventOccurrence) =>
      setEditor({ mode: "delete", occurrence }),
    closeEditor: () => setEditor({ mode: "closed" }),
  };
}

export type EventEditorController = ReturnType<typeof useEventEditor>;
