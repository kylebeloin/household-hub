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

function CalendarLoadBoundary({ fallback, children }: IBoundaryProps) {
  const store = useCalendarStore();
  return (
    <ResourceBoundary
      store={store}
      fallback={fallback}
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
export function CalendarBoundary({ fallback, children }: IBoundaryProps) {
  return (
    <HouseholdScope purpose="to share a calendar" fallback={fallback}>
      <CalendarProvider>
        <CalendarLoadBoundary fallback={fallback}>
          {children}
        </CalendarLoadBoundary>
      </CalendarProvider>
    </HouseholdScope>
  );
}
