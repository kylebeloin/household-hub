import { useState } from "react";
import { calendarEvents } from "../../contexts/calendar";
import { useResourceStore } from "../../contexts/household";
import type { ICalendar } from "../../models";
import { parseDate } from "./calendarTime";
import { EditScope } from "./EditScope";
import type { EventEditorState } from "./EventEditorState";
import {
  changeDraftInterval,
  draftInput,
  draftOccurrenceInput,
  newEventDraft,
  occurrenceDraft,
  shiftToSeries,
  type EventIntervalField,
  type IEventDraft,
} from "./eventDraft";
import { RepeatOption, repeatLabel } from "./recurrence";

interface IEventFormOptions {
  editor: Extract<EventEditorState, { mode: "create" } | { mode: "edit" }>;
  /** The viewer's zone; new events are planned in it. */
  timeZone: string;
  calendars: ICalendar[];
}

/** State and commands for the full form: create an event, or edit one occurrence, its following ones or its series. */
export function useEventFormViewModel({
  editor,
  timeZone,
  calendars,
}: IEventFormOptions) {
  const store = useResourceStore(calendarEvents);
  const occurrence = editor.mode === "edit" ? editor.occurrence : null;
  const isRecurring = !!occurrence?.rrule;
  const [scope, setScope] = useState<EditScope>(
    isRecurring ? EditScope.This : EditScope.All,
  );
  const writable = calendars.filter((calendar) => !calendar.readOnly);
  const [initial] = useState<IEventDraft>(() => {
    if (editor.mode === "edit") return occurrenceDraft(editor.occurrence);
    const draft = newEventDraft(
      editor.date,
      writable[0]?.id ?? "",
      editor.time,
    );
    return editor.prefill ? { ...draft, ...editor.prefill } : draft;
  });
  const zone = occurrence?.timezone ?? timeZone;
  const readOnly =
    !!occurrence &&
    calendars.some(
      (calendar) => calendar.id === occurrence.calendarId && calendar.readOnly,
    );

  /** Resolves to `{ error }` for an expected rejection; throws when the request fails. */
  async function save(draft: IEventDraft): Promise<{ error: string } | void> {
    if (!occurrence) {
      const [input, invalid] = draftInput(draft, zone);
      if (invalid !== null) return { error: invalid };
      return store.create(input);
    }
    const { id, originalStart } = occurrence;
    if (!isRecurring || scope === EditScope.All) {
      const target = isRecurring
        ? shiftToSeries(draft, occurrence, await store.getSeries(id))
        : draft;
      const [input, invalid] = draftInput(target, zone);
      if (invalid !== null) return { error: invalid };
      return store.replace(id, input);
    }
    if (scope === EditScope.This) {
      const [input, invalid] = draftOccurrenceInput(draft, zone);
      if (invalid !== null) return { error: invalid };
      return store.updateOccurrence(id, originalStart, input);
    }
    const [input, invalid] = draftInput(draft, zone);
    if (invalid !== null) return { error: invalid };
    return store.replaceFollowing(id, originalStart, input);
  }

  return {
    initial,
    isNew: !occurrence,
    changeInterval: (
      draft: IEventDraft,
      field: EventIntervalField,
      value: string,
    ) =>
      occurrence
        ? { [field]: value }
        : changeDraftInterval(draft, field, value, zone),
    isRecurring,
    readOnly,
    scope,
    setScope,
    /** Calendar, attendees, all-day and repeat belong to the series, so one occurrence cannot change them. */
    seriesFieldsLocked: isRecurring && scope === EditScope.This,
    writableCalendars: writable,
    zoneNote: zone === timeZone ? null : `Times are in ${zone}.`,
    /** The occurrence being edited, for its Delete button. */
    occurrence,
    /** The repeat choices, labelled against the draft's start date. */
    repeatChoices: (startDate: string) => {
      const start = parseDate(startDate);
      return Object.values(RepeatOption)
        .filter(
          (option) =>
            option !== RepeatOption.Custom || initial.customRule !== null,
        )
        .map((option) => ({
          value: option,
          label: start ? repeatLabel(option, start) : option,
        }));
    },
    save,
  };
}
