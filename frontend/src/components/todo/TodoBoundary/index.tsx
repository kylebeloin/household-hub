import {
  ResolveTodos,
  TodoProvider,
  useTodoStore,
} from "../../../contexts/todo";
import {
  ResourceBoundary,
  type IBoundaryProps,
} from "../../errors/ResourceBoundary";
import { HouseholdScope } from "../../household/HouseholdScope";

function TodoLoadBoundary({
  fallback,
  refreshEvery,
  children,
}: IBoundaryProps) {
  const store = useTodoStore();
  return (
    <ResourceBoundary
      store={store}
      fallback={fallback}
      refreshEvery={refreshEvery}
      failure="Unable to load to-dos."
      notification={{
        key: "todos-unavailable",
        message: "We couldn't load your to-dos. Please try again.",
      }}
    >
      <ResolveTodos>{children}</ResolveTodos>
    </ResourceBoundary>
  );
}

/** Loads the household, then its to-dos, and provides both to `children`. */
export function TodoBoundary({
  fallback,
  refreshEvery,
  children,
}: IBoundaryProps) {
  return (
    <HouseholdScope purpose="to share to-dos" fallback={fallback}>
      <TodoProvider>
        <TodoLoadBoundary fallback={fallback} refreshEvery={refreshEvery}>
          {children}
        </TodoLoadBoundary>
      </TodoProvider>
    </HouseholdScope>
  );
}
