import {
  ResolveTodos,
  TodosProvider,
  useTodosStore,
} from "../../../contexts/todo";
import {
  ResourceBoundary,
  type IBoundaryProps,
} from "../../errors/ResourceBoundary";
import { HouseholdScope } from "../../household/HouseholdScope";

function TodoLoadBoundary({ children, ...props }: IBoundaryProps) {
  const store = useTodosStore();
  return (
    <ResourceBoundary
      {...props}
      store={store}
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
  children,
  fallback,
  refreshEvery,
}: IBoundaryProps) {
  return (
    <HouseholdScope purpose="to share to-dos" fallback={fallback}>
      <TodosProvider>
        <TodoLoadBoundary fallback={fallback} refreshEvery={refreshEvery}>
          {children}
        </TodoLoadBoundary>
      </TodosProvider>
    </HouseholdScope>
  );
}
