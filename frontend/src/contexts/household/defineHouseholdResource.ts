import { createContext } from "react";
import type {
  HouseholdResourceLoader,
  HouseholdResourceStore,
  IHouseholdResource,
  IHouseholdResourceScope,
} from "./IHouseholdResource";

interface IHouseholdResourceDefinition<T, C, A> {
  name: string;
  load: HouseholdResourceLoader<T, A>;
  /** Required when the resource takes `args`. */
  key?: (args: A) => string;
  commands: (scope: IHouseholdResourceScope) => C;
}

/** Declares a household-scoped resource once; mount it with `HouseholdResourceProvider`. */
export function defineHouseholdResource<T, C, A = void>({
  name,
  load,
  key = () => "",
  commands,
}: IHouseholdResourceDefinition<T, C, A>): IHouseholdResource<T, C, A> {
  return {
    name,
    load,
    key,
    commands,
    storeContext: createContext<HouseholdResourceStore<T, C> | null>(null),
    valueContext: createContext<{ value: T } | null>(null),
  };
}
