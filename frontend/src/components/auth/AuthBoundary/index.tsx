import type { PropsWithChildren } from "react";
import { useUserStore } from "../../../contexts/user";
import { ResourceBoundary } from "../../errors/ResourceBoundary";

export function AuthBoundary({ children }: PropsWithChildren) {
  const store = useUserStore();
  return (
    <ResourceBoundary
      store={store}
      loading="Checking session…"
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
