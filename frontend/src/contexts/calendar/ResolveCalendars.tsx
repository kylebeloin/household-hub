import type { PropsWithChildren } from "react";
import { ResolveResource } from "../../utils/resource";
import { CalendarsContext } from "./CalendarContext";
import { useCalendarStore } from "./useCalendarStore";

/** Waits for the calendars and provides them to `useCalendars`. Render under Suspense and an ErrorBoundary. */
export function ResolveCalendars({ children }: PropsWithChildren) {
  const { promise } = useCalendarStore();
  return (
    <ResolveResource promise={promise} context={CalendarsContext}>
      {children}
    </ResolveResource>
  );
}
