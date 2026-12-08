import { calendars } from "../../../contexts/calendar";
import type { IBoundaryProps } from "../../errors/ResourceBoundary";
import { HouseholdResourceBoundary } from "../../household/HouseholdResourceBoundary";

/** Loads the household, then its calendars, and provides both to `children`. */
export function CalendarBoundary(props: IBoundaryProps) {
  return (
    <HouseholdResourceBoundary
      {...props}
      resource={calendars}
      purpose="to share a calendar"
      failure="Unable to load calendars."
      notification={{
        key: "calendars-unavailable",
        message: "We couldn't load your calendars. Please try again.",
      }}
    />
  );
}
