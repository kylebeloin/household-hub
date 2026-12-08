import { useState } from "react";
import { calendarEvents } from "../../contexts/calendar";
import { useResourceStore } from "../../contexts/household";
import type { ICalendar } from "../../models";
import { Temporal } from "../../utils/time";
import { formatDay } from "./calendarTime";
import { draftInput, newEventDraft } from "./eventDraft";
import type { IEventPrefill } from "./EventEditorState";

interface IQuickCreateOptions {
  date: string;
  /** `HH:MM`; a day without a time makes an all-day event. */
  time?: string;
  timeZone: string;
  /** `visible` is the filter's state; a new event goes to the first shown calendar. */
  calendars: (ICalendar & { visible?: boolean })[];
}

/** A title-only event at a tapped slot or day, with a way on to the full form. */
export function useQuickCreateViewModel({
  date,
  time,
  timeZone,
  calendars,
}: IQuickCreateOptions) {
  const store = useResourceStore(calendarEvents);
  const writable = calendars.filter((calendar) => !calendar.readOnly);
  const [initial] = useState<IEventPrefill>(() => ({
    title: "",
    calendarId:
      writable.find((calendar) => calendar.visible !== false)?.id ??
      writable[0]?.id ??
      "",
  }));
  const day = Temporal.PlainDate.from(date);
  const when = time
    ? `${formatDay(day)}, ${day
        .toPlainDateTime(time)
        .toLocaleString(undefined, { hour: "numeric", minute: "2-digit" })}`
    : `${formatDay(day)}, all day`;

  /** Resolves to `{ error }` for an expected rejection; throws when the request fails. */
  async function save(
    values: IEventPrefill,
  ): Promise<{ error: string } | void> {
    const draft = {
      ...newEventDraft(date, values.calendarId, time),
      title: values.title,
      allDay: !time,
    };
    const [input, invalid] = draftInput(draft, timeZone);
    if (invalid !== null) return { error: invalid };
    return store.create(input);
  }

  return {
    initial,
    when,
    writableCalendars: writable,
    save,
  };
}
