import { calendarSubscriptions } from "../../../contexts/calendar";
import type { IBoundaryProps } from "../../errors/ResourceBoundary";
import { HouseholdResourceBoundary } from "../../household/HouseholdResourceBoundary";

/** Loads the household's calendar subscriptions and provides them to `children`. */
export function CalendarSubscriptionsBoundary(props: IBoundaryProps) {
  return (
    <HouseholdResourceBoundary
      {...props}
      resource={calendarSubscriptions}
      purpose="to share a calendar"
      failure="Unable to load subscribed calendars."
      notification={{
        key: "calendar-subscriptions-unavailable",
        message:
          "We couldn't load your subscribed calendars. Please try again.",
      }}
    />
  );
}
