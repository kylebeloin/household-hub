import type { PropsWithChildren } from "react";
import { CalendarStoreContext } from "./CalendarContext";
import { useCalendarController } from "./useCalendarController";

/** Mount under `HouseholdScope`. */
export function CalendarProvider({ children }: PropsWithChildren) {
  const store = useCalendarController();
  return <CalendarStoreContext value={store}>{children}</CalendarStoreContext>;
}
