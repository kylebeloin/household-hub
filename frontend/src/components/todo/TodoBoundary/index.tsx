import type { PropsWithChildren } from "react";
import {
  ResolveTodos,
  TodoProvider,
  useTodoStore,
} from "../../../contexts/todo";
import { ResourceBoundary } from "../../errors/ResourceBoundary";
import { HouseholdScope } from "../../household/HouseholdScope";

function TodoLoadBoundary({ children }: PropsWithChildren) {
  const store = useTodoStore();
  return (
    <ResourceBoundary
      store={store}
      loading="Loading to-dos…"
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
export function TodoBoundary({ children }: PropsWithChildren) {
  return (
    <HouseholdScope purpose="to share to-dos">
      <TodoProvider>
        <TodoLoadBoundary>{children}</TodoLoadBoundary>
      </TodoProvider>
    </HouseholdScope>
  );
}
