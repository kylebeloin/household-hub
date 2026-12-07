import {
  GroceryListProvider,
  ResolveGroceryList,
  useGroceryListStore,
} from "../../../contexts/grocery";
import {
  ResourceBoundary,
  type IBoundaryProps,
} from "../../errors/ResourceBoundary";
import { HouseholdScope } from "../../household/HouseholdScope";

interface IGroceryListBoundaryProps extends IBoundaryProps {
  listId: string;
}

function GroceryListLoadBoundary({ fallback, children }: IBoundaryProps) {
  const store = useGroceryListStore();
  return (
    <ResourceBoundary
      store={store}
      fallback={fallback}
      failure="Unable to load this grocery list."
      notification={{
        key: "grocery-list-unavailable",
        message: "We couldn't load this grocery list. Please try again.",
      }}
    >
      <ResolveGroceryList>{children}</ResolveGroceryList>
    </ResourceBoundary>
  );
}

/** Loads the household, then the list, and provides both to `children`. */
export function GroceryListBoundary({
  listId,
  fallback,
  children,
}: IGroceryListBoundaryProps) {
  return (
    <HouseholdScope purpose="to share grocery lists" fallback={fallback}>
      <GroceryListProvider listId={listId}>
        <GroceryListLoadBoundary fallback={fallback}>
          {children}
        </GroceryListLoadBoundary>
      </GroceryListProvider>
    </HouseholdScope>
  );
}
