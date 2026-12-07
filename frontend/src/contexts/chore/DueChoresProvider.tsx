import type { PropsWithChildren } from "react";
import { DueChoresStoreContext } from "./ChoreContext";
import { useDueChoresController } from "./useDueChoresController";

/** Mount under `HouseholdScope`. */
export function DueChoresProvider({ children }: PropsWithChildren) {
  const store = useDueChoresController();
  return (
    <DueChoresStoreContext value={store}>{children}</DueChoresStoreContext>
  );
}
