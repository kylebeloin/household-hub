import {
  CalendarProvider,
  ResolveCalendars,
  useCalendarStore,
} from "../../../contexts/calendar";
import {
  ResourceBoundary,
  type IBoundaryProps,
} from "../../errors/ResourceBoundary";
import { HouseholdScope } from "../../household/HouseholdScope";

function CalendarLoadBoundary({
  fallback,
  refreshEvery,
  children,
}: IBoundaryProps) {
  const store = useCalendarStore();
  return (
    <ResourceBoundary
      store={store}
      fallback={fallback}
      refreshEvery={refreshEvery}
      failure="Unable to load calendars."
      notification={{
        key: "calendars-unavailable",
        message: "We couldn't load your calendars. Please try again.",
      }}
    >
      <ResolveCalendars>{children}</ResolveCalendars>
    </ResourceBoundary>
  );
}

/** Loads the household, then its calendars, and provides both to `children`. */
export function CalendarBoundary({
  fallback,
  refreshEvery,
  children,
}: IBoundaryProps) {
  return (
    <HouseholdScope purpose="to share a calendar" fallback={fallback}>
      <CalendarProvider>
        <CalendarLoadBoundary fallback={fallback} refreshEvery={refreshEvery}>
          {children}
        </CalendarLoadBoundary>
      </CalendarProvider>
    </HouseholdScope>
  );
}
