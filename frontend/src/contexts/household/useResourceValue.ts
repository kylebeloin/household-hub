import { useRequiredContext } from "../../utils/resource";
import type { IHouseholdResource } from "./IHouseholdResource";

/** The resolved value of `resource`. Use below `ResolveHouseholdResource`. */
export function useResourceValue<T, C, A>(
  resource: IHouseholdResource<T, C, A>,
): T {
  return useRequiredContext(
    resource.valueContext,
    `useResourceValue(${resource.name})`,
    "ResolveHouseholdResource",
  ).value;
}
