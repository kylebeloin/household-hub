import { useState } from "react";
import { useCalendarEventsStore } from "../../contexts/calendar";
import type { ICalendar } from "../../models";
import { StaleContextError } from "../../services/errors";
import { useSubmission } from "../useSubmission";
import { parseDate } from "./calendarTime";
import { EditScope } from "./EditScope";
import type { EventEditorState } from "./EventEditorState";
import {
  draftInput,
  draftOccurrenceInput,
  newEventDraft,
  occurrenceDraft,
  shiftToSeries,
  type IEventDraft,
} from "./eventDraft";
import { RepeatOption, repeatLabel } from "./recurrence";

interface IEventFormOptions {
  editor: Exclude<EventEditorState, { mode: "closed" }>;
  /** The viewer's zone; new events are planned in it. */
  timeZone: string;
  calendars: ICalendar[];
}

/** State and commands for creating an event, or editing one occurrence, its following ones or its series. */
export function useEventFormViewModel({
  editor,
  timeZone,
  calendars,
}: IEventFormOptions) {
  const store = useCalendarEventsStore();
  const occurrence = editor.mode === "edit" ? editor.occurrence : null;
  const isRecurring = !!occurrence?.rrule;
  const [scope, setScope] = useState<EditScope>(
    isRecurring ? EditScope.This : EditScope.All,
  );
  const { isPending, submit, reset } = useSubmission<void>();
  const writable = calendars.filter((calendar) => !calendar.readOnly);
  const [initial] = useState<IEventDraft>(() =>
    occurrence
      ? occurrenceDraft(occurrence)
      : newEventDraft(
          editor.mode === "create" ? editor.date : "",
          writable[0]?.id ?? "",
          editor.mode === "create" ? editor.time : undefined,
        ),
  );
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

  /** Resolves to an error message, or `null` when it was deleted or did not run. */
  async function remove(): Promise<string | null> {
    if (!occurrence) return null;
    const { id, originalStart } = occurrence;
    const result = await submit(() =>
      !isRecurring || scope === EditScope.All
        ? store.remove(id)
        : scope === EditScope.This
          ? store.cancelOccurrence(id, originalStart)
          : store.deleteFollowing(id, originalStart),
    );
    const error = result?.[1];
    if (!error) return null;
    // The store reloads the household; a retry must still run.
    if (error instanceof StaleContextError) {
      reset();
      return "Your household changed, so this event was not deleted.";
    }
    return "We couldn't delete this event. Please try again.";
  }

  return {
    initial,
    isNew: !occurrence,
    isRecurring,
    readOnly,
    scope,
    setScope,
    /** Calendar, attendees, all-day and repeat belong to the series, so one occurrence cannot change them. */
    seriesFieldsLocked: isRecurring && scope === EditScope.This,
    writableCalendars: writable,
    zoneNote: zone === timeZone ? null : `Times are in ${zone}.`,
    isDeleting: isPending,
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
    remove,
  };
}
