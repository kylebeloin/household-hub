import { useRequiredContext } from "../../utils/resource";
import type {
  HouseholdResourceStore,
  IHouseholdResource,
} from "./IHouseholdResource";

/** The resource's promise and commands, without resolving it. */
export function useResourceStore<T, C, A>(
  resource: IHouseholdResource<T, C, A>,
): HouseholdResourceStore<T, C> {
  return useRequiredContext(
    resource.storeContext,
    `useResourceStore(${resource.name})`,
    "HouseholdResourceProvider",
  );
}
