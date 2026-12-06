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

  // A stale rejection means the server's view differs from ours, so reload both.
  async function write(work: () => Promise<void>) {
    const [, error] = await tryCatch(work);
    if (error) {
      if (error instanceof StaleContextError) {
        refresh();
        refreshUser();
      }
      throw error;
    }
    refresh();
  }

  async function create(input: IHouseholdInput) {
    await write(() => HouseholdService.create(input));
    refreshUser();
  }

  function update(householdId: string, input: IHouseholdInput) {
    return write(() => HouseholdService.update(householdId, input));
  }

  function addMember(householdId: string, input: IHouseholdMemberInput) {
    return write(() => HouseholdService.addMember(householdId, input));
  }

  async function deleteHousehold(householdId: string) {
    await write(() => HouseholdService.delete(householdId));
    refreshUser();
  }

  return {
    promise,
    refresh,
    isRefreshing,
    create,
    update,
    addMember,
    deleteHousehold,
  };
}

export type HouseholdStore = ReturnType<typeof useHouseholdController>;
