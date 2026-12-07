import type { PropsWithChildren } from "react";
import type { ICalendarEventRange } from "../../models";
import { CalendarEventsStoreContext } from "./CalendarEventsContext";
import { useCalendarEventsController } from "./useCalendarEventsController";

interface ICalendarEventsProviderProps extends PropsWithChildren {
  range: ICalendarEventRange;
}

/** Mount under `HouseholdScope`, keyed by the range so a new range loads afresh. */
export function CalendarEventsProvider({
  range,
  children,
}: ICalendarEventsProviderProps) {
  const store = useCalendarEventsController(range);
  return (
    <CalendarEventsStoreContext value={store}>
      {children}
    </CalendarEventsStoreContext>
  );
}
