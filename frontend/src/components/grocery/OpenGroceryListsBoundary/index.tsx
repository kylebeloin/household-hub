import {
  OpenGroceryListsProvider,
  ResolveOpenGroceryLists,
  useOpenGroceryListsStore,
} from "../../../contexts/grocery";
import {
  ResourceBoundary,
  type IBoundaryProps,
} from "../../errors/ResourceBoundary";
import { HouseholdScope } from "../../household/HouseholdScope";

function OpenGroceryListsLoadBoundary({
  fallback,
  refreshEvery,
  children,
}: IBoundaryProps) {
  const store = useOpenGroceryListsStore();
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
      <ResolveOpenGroceryLists>{children}</ResolveOpenGroceryLists>
    </ResourceBoundary>
  );
}

/** Loads the household, then its open grocery lists, and provides both to `children`. */
export function OpenGroceryListsBoundary({
  fallback,
  refreshEvery,
  children,
}: IBoundaryProps) {
  return (
    <HouseholdScope purpose="to share grocery lists" fallback={fallback}>
      <OpenGroceryListsProvider>
        <OpenGroceryListsLoadBoundary
          fallback={fallback}
          refreshEvery={refreshEvery}
        >
          {children}
        </OpenGroceryListsLoadBoundary>
      </OpenGroceryListsProvider>
    </HouseholdScope>
  );
}
