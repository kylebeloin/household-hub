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

function ChoreOverviewLoadBoundary({ fallback, children }: IBoundaryProps) {
  const store = useChoreOverviewStore();
  return (
    <ResourceBoundary
      store={store}
      fallback={fallback}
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
export function ChoreBoundary({ fallback, children }: IBoundaryProps) {
  return (
    <HouseholdScope purpose="to share chores" fallback={fallback}>
      <ChoreOverviewProvider>
        <ChoreOverviewLoadBoundary fallback={fallback}>
          {children}
        </ChoreOverviewLoadBoundary>
      </ChoreOverviewProvider>
    </HouseholdScope>
  );
}
