import type { PropsWithChildren } from "react";
import {
  CalendarProvider,
  ResolveCalendars,
  useCalendarStore,
} from "../../../contexts/calendar";
import { ResourceBoundary } from "../../errors/ResourceBoundary";
import { HouseholdScope } from "../../household/HouseholdScope";

function CalendarLoadBoundary({ children }: PropsWithChildren) {
  const store = useCalendarStore();
  return (
    <ResourceBoundary
      store={store}
      loading="Loading calendars…"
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
export function CalendarBoundary({ children }: PropsWithChildren) {
  return (
    <HouseholdScope purpose="to share a calendar">
      <CalendarProvider>
        <CalendarLoadBoundary>{children}</CalendarLoadBoundary>
      </CalendarProvider>
    </HouseholdScope>
  );
}
