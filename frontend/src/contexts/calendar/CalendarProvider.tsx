import type { PropsWithChildren } from "react";
import { CalendarContext } from "./CalendarContext";
import { useCalendarController } from "./useCalendarController";

/** Mount under a loaded household, keyed by household id. */
export function CalendarProvider({ children }: PropsWithChildren) {
  const store = useCalendarController();
  return <CalendarContext value={store}>{children}</CalendarContext>;
}
