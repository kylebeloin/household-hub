import type { PropsWithChildren } from "react";
import type { ICalendarEventRange } from "../../models";
import { CalendarEventsStoreContext } from "./CalendarEventsContext";
import { useCalendarEventsController } from "./useCalendarEventsController";

interface ICalendarEventsProviderProps extends PropsWithChildren {
  range: ICalendarEventRange;
}

/** Mount under `HouseholdScope`; a new range loads in place, so change it in a transition to keep the old range on screen. */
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
