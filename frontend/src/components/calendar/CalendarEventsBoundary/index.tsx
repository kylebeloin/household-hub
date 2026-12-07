import {
  ResolveCalendarEvents,
  useCalendarEventsStore,
} from "../../../contexts/calendar";
import {
  ResourceBoundary,
  type IBoundaryProps,
} from "../../errors/ResourceBoundary";

/** Provides the range's occurrences to `useCalendarEvents` once they load, with a retry when they fail. */
export function CalendarEventsBoundary({
  fallback,
  refreshEvery,
  children,
}: IBoundaryProps) {
  const store = useCalendarEventsStore();
  return (
    <ResourceBoundary
      store={store}
      fallback={fallback}
      refreshEvery={refreshEvery}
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
