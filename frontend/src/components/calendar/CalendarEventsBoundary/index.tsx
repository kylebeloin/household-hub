import { calendarEvents } from "../../../contexts/calendar";
import type { IBoundaryProps } from "../../errors/ResourceBoundary";
import { HouseholdResourceLoadBoundary } from "../../household/HouseholdResourceLoadBoundary";

/** Provides the range's occurrences once they load, with a retry when they fail. Mount under the events provider. */
export function CalendarEventsBoundary(props: IBoundaryProps) {
  return (
    <HouseholdResourceLoadBoundary
      {...props}
      resource={calendarEvents}
      failure="Unable to load events."
      notification={{
        key: "events-unavailable",
        message: "We couldn't load your events. Please try again.",
      }}
    />
  );
}
