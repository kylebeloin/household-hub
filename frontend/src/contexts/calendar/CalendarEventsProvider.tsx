import type { PropsWithChildren } from "react";
import type { ICalendarEventRange } from "../../models";
import { CalendarEventsContext } from "./CalendarEventsContext";
import { useCalendarEventsController } from "./useCalendarEventsController";

interface ICalendarEventsProviderProps extends PropsWithChildren {
  range: ICalendarEventRange;
}

/** Mount under a loaded household, keyed by the range so a new range loads afresh. */
export function CalendarEventsProvider({
  range,
  children,
}: ICalendarEventsProviderProps) {
  const store = useCalendarEventsController(range);
  return (
    <CalendarEventsContext value={store}>{children}</CalendarEventsContext>
  );
}
