import { useEffect, useEffectEvent } from "react";
import { StaleContextError } from "../../services/errors";
import { reportResourceFallback } from "../../services/logging";
import type { IHouseholdData } from "../../services/household";
import { useResource } from "../../utils/resource";
import { tryCatch } from "../../utils/tryCatch";
import { useCurrentHousehold } from "./useCurrentHousehold";
import { useHouseholdStore } from "./useHouseholdStore";

/** Loads one household-scoped resource. */
export type HouseholdLoader<T> = (
  household: IHouseholdData,
  signal: AbortSignal,
) => Promise<T>;

type Loader = (signal: AbortSignal) => Promise<unknown>;

// `useResource` shares requests per loader, so each household, resource and key gets one stable loader; weak keys drop them when the household reloads.
const loaders = new WeakMap<IHouseholdData, Map<string, Loader>>();

function loaderFor<T>(
  household: IHouseholdData,
  cacheKey: string,
  load: HouseholdLoader<T>,
): (signal: AbortSignal) => Promise<T> {
  const byKey = loaders.get(household) ?? new Map<string, Loader>();
  loaders.set(household, byKey);
  const existing = byKey.get(cacheKey);
  if (existing) return existing as (signal: AbortSignal) => Promise<T>;
  const loader = (signal: AbortSignal) => load(household, signal);
  byKey.set(cacheKey, loader);
  return loader;
}

/**
 * A resource of the current household. A stale rejection, on load or on a
 * write, reloads the household. `name` identifies the resource and `key` its
 * arguments (such as a date range), so `load` may be an inline function.
 */
export function useHouseholdResource<T>(
  name: string,
  load: HouseholdLoader<T>,
  key = "",
) {
  const household = useCurrentHousehold();
  const { invalidate } = useHouseholdStore();
  const onStaleError = (error: unknown) => {
    if (error instanceof StaleContextError) invalidate();
  };
  const resource = useResource(loaderFor(household, `${name}/${key}`, load), {
    onRefreshError: onStaleError,
    onFallback: (error) => reportResourceFallback(`${name}/${key}`, error),
  });
  const { promise, refresh } = resource;

  const onLoadError = useEffectEvent(onStaleError);

  useEffect(() => {
    promise.catch((error: unknown) => onLoadError(error));
  }, [promise]);

  /** Runs a write, then `onSuccess` (a refresh by default); rethrows failures. */
  async function write(
    work: () => Promise<unknown>,
    onSuccess: () => void = refresh,
  ): Promise<void> {
    const [, error] = await tryCatch(work);
    if (error instanceof StaleContextError) invalidate();
    if (error) throw error;
    onSuccess();
  }

  return { ...resource, household, write };
}
