import type { PropsWithChildren } from "react";
import { ResolveResource } from "../../utils/resource";
import { CalendarEventsContext } from "./CalendarEventsContext";
import { useCalendarEventsStore } from "./useCalendarEventsStore";

/** Waits for the range's occurrences and provides them to `useCalendarEvents`. Render under Suspense and an ErrorBoundary. */
export function ResolveCalendarEvents({ children }: PropsWithChildren) {
  const { promise } = useCalendarEventsStore();
  return (
    <ResolveResource promise={promise} context={CalendarEventsContext}>
      {children}
    </ResolveResource>
  );
}
