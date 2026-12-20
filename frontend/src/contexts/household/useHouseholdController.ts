import { useCallback, useEffect, useEffectEvent } from "react";
import type {
  IHouseholdInput,
  IHouseholdMemberInput,
  IHouseholdMemberUpdate,
} from "../../models";
import { SessionExpiredError, StaleContextError } from "../../services/errors";
import { HouseholdService } from "../../services/household";
import { reportResourceFallback } from "../../services/logging";
import { useResource } from "../../utils/resource";
import { tryCatch } from "../../utils/tryCatch";
import { useSignedInUser, useUserStore } from "../user";

/** Owns the signed-in user's household resource and the writes that change it. */
export function useHouseholdController() {
  // Creating or deleting a household changes the user's `householdId`.
  const { refresh: refreshUser } = useUserStore();
  const { householdId } = useSignedInUser();
  const loadHousehold = useCallback(
    (signal: AbortSignal) => HouseholdService.getHousehold(householdId, signal),
    [householdId],
  );
  function onSessionError(error: unknown) {
    if (error instanceof SessionExpiredError) refreshUser();
  }
  const { promise, refresh, isRefreshing } = useResource(loadHousehold, {
    onRefreshError: onSessionError,
    onFallback: (error) => reportResourceFallback("household", error),
  });
  const onLoadError = useEffectEvent(onSessionError);
  useEffect(() => {
    promise.catch((error: unknown) => onLoadError(error));
  }, [promise]);

  // Membership lives on the user, so a household change reloads both.
  function invalidate() {
    refresh();
    refreshUser();
  }

  async function write(work: () => Promise<void>, onSuccess = refresh) {
    const [, error] = await tryCatch(work);
    if (error instanceof StaleContextError) invalidate();
    if (error) throw error;
    onSuccess();
  }

  return {
    promise,
    refresh,
    isRefreshing,
    /** Reloads the household and the user's membership after a stale rejection. */
    invalidate,
    create: (input: IHouseholdInput) =>
      write(() => HouseholdService.create(input), invalidate),
    update: (householdId: string, input: IHouseholdInput) =>
      write(() => HouseholdService.update(householdId, input)),
    addMember: (householdId: string, input: IHouseholdMemberInput) =>
      write(() => HouseholdService.addMember(householdId, input)),
    updateMember: (
      householdId: string,
      id: string,
      input: IHouseholdMemberUpdate,
    ) =>
      write(
        () => HouseholdService.updateMember(householdId, id, input),
        invalidate,
      ),
    resetMemberPassword: (householdId: string, id: string, password: string) =>
      write(() =>
        HouseholdService.resetMemberPassword(householdId, id, password),
      ),
    removeMember: (householdId: string, id: string) =>
      write(() => HouseholdService.removeMember(householdId, id)),
    deleteHousehold: (householdId: string) =>
      write(() => HouseholdService.delete(householdId), invalidate),
  };
}

export type HouseholdStore = ReturnType<typeof useHouseholdController>;
