import type { PropsWithChildren } from "react";
import { ResolveResource } from "../../utils/resource";
import { DueChoresContext } from "./ChoreContext";
import { useDueChoresStore } from "./useDueChoresStore";

/** Waits for the due chores and provides them to `useDueChores`. Render under Suspense and an ErrorBoundary. */
export function ResolveDueChores({ children }: PropsWithChildren) {
  const { promise } = useDueChoresStore();
  return (
    <ResolveResource promise={promise} context={DueChoresContext}>
      {children}
    </ResolveResource>
  );
}
