import {
  ChoreOverviewProvider,
  ResolveChoreOverview,
  useChoreOverviewStore,
} from "../../../contexts/chore";
import {
  ResourceBoundary,
  type IBoundaryProps,
} from "../../errors/ResourceBoundary";
import { HouseholdScope } from "../../household/HouseholdScope";

function ChoreOverviewLoadBoundary({
  fallback,
  refreshEvery,
  children,
}: IBoundaryProps) {
  const store = useChoreOverviewStore();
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
      <ResolveChoreOverview>{children}</ResolveChoreOverview>
    </ResourceBoundary>
  );
}

/** Loads the household, then its chores and what is due, and provides both to `children`. */
export function ChoreBoundary({
  fallback,
  refreshEvery,
  children,
}: IBoundaryProps) {
  return (
    <HouseholdScope purpose="to share chores" fallback={fallback}>
      <ChoreOverviewProvider>
        <ChoreOverviewLoadBoundary
          fallback={fallback}
          refreshEvery={refreshEvery}
        >
          {children}
        </ChoreOverviewLoadBoundary>
      </ChoreOverviewProvider>
    </HouseholdScope>
  );
}
