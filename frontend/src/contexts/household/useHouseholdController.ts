import type { IHouseholdInput, IHouseholdMemberInput } from "../../models";
import { StaleContextError } from "../../services/errors";
import { HouseholdService } from "../../services/household";
import { useResource } from "../../utils/resource";
import { tryCatch } from "../../utils/tryCatch";
import { useUserStore } from "../user";

/** Owns the signed-in user's household resource and the writes that change it. */
export function useHouseholdController() {
  // Creating or deleting a household changes the user's `householdId`.
  const { refresh: refreshUser } = useUserStore();
  const { promise, refresh, isRefreshing } = useResource(
    HouseholdService.getHousehold,
  );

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
    deleteHousehold: (householdId: string) =>
      write(() => HouseholdService.delete(householdId), invalidate),
  };
}

export type HouseholdStore = ReturnType<typeof useHouseholdController>;
