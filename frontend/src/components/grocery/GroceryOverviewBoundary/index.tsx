import {
  GroceryOverviewProvider,
  ResolveGroceryOverview,
  useGroceryOverviewStore,
} from "../../../contexts/grocery";
import {
  ResourceBoundary,
  type IBoundaryProps,
} from "../../errors/ResourceBoundary";
import { HouseholdScope } from "../../household/HouseholdScope";

interface IGroceryOverviewBoundaryProps extends IBoundaryProps {
  /** Past-trip search; change it in a transition. */
  query: string;
}

function GroceryOverviewLoadBoundary({
  fallback,
  refreshEvery,
  children,
}: IBoundaryProps) {
  const store = useGroceryOverviewStore();
  return (
    <ResourceBoundary
      store={store}
      fallback={fallback}
      refreshEvery={refreshEvery}
      failure="Unable to load grocery lists."
      notification={{
        key: "groceries-unavailable",
        message: "We couldn't load your grocery lists. Please try again.",
      }}
    >
      <ResolveGroceryOverview>{children}</ResolveGroceryOverview>
    </ResourceBoundary>
  );
}

/** Loads the household, then its grocery overview, and provides both to `children`. */
export function GroceryOverviewBoundary({
  query,
  fallback,
  refreshEvery,
  children,
}: IGroceryOverviewBoundaryProps) {
  return (
    <HouseholdScope purpose="to share grocery lists" fallback={fallback}>
      <GroceryOverviewProvider query={query}>
        <GroceryOverviewLoadBoundary
          fallback={fallback}
          refreshEvery={refreshEvery}
        >
          {children}
        </GroceryOverviewLoadBoundary>
      </GroceryOverviewProvider>
    </HouseholdScope>
  );
}
