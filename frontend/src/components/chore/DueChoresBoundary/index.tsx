import {
  DueChoresProvider,
  ResolveDueChores,
  useDueChoresStore,
} from "../../../contexts/chore";
import {
  ResourceBoundary,
  type IBoundaryProps,
} from "../../errors/ResourceBoundary";
import { HouseholdScope } from "../../household/HouseholdScope";

function DueChoresLoadBoundary({
  fallback,
  refreshEvery,
  children,
}: IBoundaryProps) {
  const store = useDueChoresStore();
  return (
    <ResourceBoundary
      store={store}
      fallback={fallback}
      refreshEvery={refreshEvery}
      failure="Unable to load chores."
      notification={{
        key: "chores-unavailable",
        message: "We couldn't load your chores. Please try again.",
      }}
    >
      <ResolveDueChores>{children}</ResolveDueChores>
    </ResourceBoundary>
  );
}

/** Loads the household, then the chores due now, and provides both to `children`. */
export function DueChoresBoundary({
  fallback,
  refreshEvery,
  children,
}: IBoundaryProps) {
  return (
    <HouseholdScope purpose="to share chores" fallback={fallback}>
      <DueChoresProvider>
        <DueChoresLoadBoundary fallback={fallback} refreshEvery={refreshEvery}>
          {children}
        </DueChoresLoadBoundary>
      </DueChoresProvider>
    </HouseholdScope>
  );
}
