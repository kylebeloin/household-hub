import type { ReactNode } from "react";
import type {
  HouseholdResourceArgs,
  IHouseholdResource,
} from "./IHouseholdResource";
import { useHouseholdResource } from "./useHouseholdResource";

type HouseholdResourceProviderProps<T, C, A> = {
  resource: IHouseholdResource<T, C, A>;
  children: ReactNode;
} & HouseholdResourceArgs<A>;

/**
 * Loads `resource` for the current household and provides its store. Mount under
 * `HouseholdScope`; new `args` load in place, so change them in a transition.
 */
export function HouseholdResourceProvider<T, C, A = void>({
  resource,
  children,
  ...rest
}: HouseholdResourceProviderProps<T, C, A>) {
  const args = rest.args as A;
  const { household, write, promise, refresh, isRefreshing } =
    useHouseholdResource(
      resource.name,
      (current, signal) => resource.load(current, signal, args),
      resource.key(args),
    );
  const StoreContext = resource.storeContext;
  const store = {
    promise,
    refresh,
    isRefreshing,
    ...resource.commands({ household, write, refresh }),
  };
  return <StoreContext value={store}>{children}</StoreContext>;
}
