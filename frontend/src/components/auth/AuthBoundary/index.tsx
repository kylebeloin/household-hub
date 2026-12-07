import { useUserStore } from "../../../contexts/user";
import {
  ResourceBoundary,
  type IBoundaryProps,
} from "../../errors/ResourceBoundary";

export function AuthBoundary({ fallback, children }: IBoundaryProps) {
  const store = useUserStore();
  return (
    <ResourceBoundary
      store={store}
      fallback={fallback}
      failure="Unable to check your session."
      notification={{
        key: "session-unavailable",
        message: "We couldn't check your session. Please try again.",
      }}
    >
      {children}
    </ResourceBoundary>
  );
}
