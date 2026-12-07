import type { PropsWithChildren } from "react";
import {
  ResolveCalendarEvents,
  useCalendarEventsStore,
} from "../../../contexts/calendar";
import { ResourceBoundary } from "../../errors/ResourceBoundary";

/** Provides the range's occurrences to `useCalendarEvents` once they load, with a retry when they fail. */
export function CalendarEventsBoundary({ children }: PropsWithChildren) {
  const store = useCalendarEventsStore();
  return (
    <ResourceBoundary
      store={store}
      loading="Loading events…"
      failure="Unable to load events."
      notification={{
        key: "events-unavailable",
        message: "We couldn't load your events. Please try again.",
      }}
    >
      <ResolveCalendarEvents>{children}</ResolveCalendarEvents>
    </ResourceBoundary>
  );
}
