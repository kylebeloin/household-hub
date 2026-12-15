import type { Context } from "react";
import type { IHouseholdData } from "../../services/household";
import type { IResolved, IResourceStore } from "../../utils/resource";

/** Runs a write, then `onSuccess` (a refresh by default); rethrows failures. */
export type HouseholdWrite = (
  work: () => Promise<unknown>,
  onSuccess?: () => void,
) => Promise<void>;

export interface IHouseholdResourceScope {
  household: IHouseholdData;
  write: HouseholdWrite;
  refresh: () => void;
}

export type HouseholdResourceStore<T, C> = IResourceStore<T> & C;

/** Loads the resource for `household`; `args` are the provider's (such as a date range). */
export type HouseholdResourceLoader<T, A> = (
  household: IHouseholdData,
  signal: AbortSignal,
  args: A,
) => Promise<T>;

/** A household-scoped resource: how to load it, its commands and the contexts that carry it. */
export interface IHouseholdResource<T, C, A> {
  name: string;
  load: HouseholdResourceLoader<T, A>;
  /** Names `args` for the shared request cache; equal keys must mean equal arguments. */
  key: (args: A) => string;
  commands: (scope: IHouseholdResourceScope) => C;
  storeContext: Context<HouseholdResourceStore<T, C> | null>;
  valueContext: Context<IResolved<T> | null>;
}

/** The `args` prop: required when the resource takes arguments, absent otherwise. */
export type HouseholdResourceArgs<A> = [A] extends [void]
  ? { args?: undefined }
  : { args: A };
