import type { ReactNode } from "react";
import { calendars } from "../../../contexts/calendar";
import { HouseholdResourceProvider } from "../../../contexts/household";
import type { IBoundaryProps } from "../../errors/ResourceBoundary";
import { HouseholdResourceLoadBoundary } from "../../household/HouseholdResourceLoadBoundary";
import { HouseholdScope } from "../../household/HouseholdScope";

interface ICalendarBoundaryProps extends IBoundaryProps {
  /** Placeholder used only while the household itself is loading. */
  householdFallback?: ReactNode;
}

/** Loads the household, then its calendars, and provides both to `children`. */
export function CalendarBoundary({
  fallback,
  householdFallback = fallback,
  refreshEvery,
  children,
}: ICalendarBoundaryProps) {
  return (
    <HouseholdScope purpose="to share a calendar" fallback={householdFallback}>
      <HouseholdResourceProvider resource={calendars}>
        <HouseholdResourceLoadBoundary
          resource={calendars}
          fallback={fallback}
          refreshEvery={refreshEvery}
          failure="Unable to load calendars."
          notification={{
            key: "calendars-unavailable",
            message: "We couldn't load your calendars. Please try again.",
          }}
        >
          {children}
        </HouseholdResourceLoadBoundary>
      </HouseholdResourceProvider>
    </HouseholdScope>
  );
}
