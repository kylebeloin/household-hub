import { todos } from "../../../contexts/todo";
import type { IBoundaryProps } from "../../errors/ResourceBoundary";
import { HouseholdResourceBoundary } from "../../household/HouseholdResourceBoundary";

/** Loads the household, then its to-dos, and provides both to `children`. */
export function TodoBoundary(props: IBoundaryProps) {
  return (
    <HouseholdResourceBoundary
      {...props}
      resource={todos}
      purpose="to share to-dos"
      failure="Unable to load to-dos."
      notification={{
        key: "todos-unavailable",
        message: "We couldn't load your to-dos. Please try again.",
      }}
    />
  );
}
