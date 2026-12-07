import type { IChoreInput } from "../../models";
import { ChoreService, type IChoreOverview } from "../../services/chore";
import { useHouseholdResource, type HouseholdLoader } from "../household";
import { occurrenceCommands } from "./occurrenceCommands";

const loadOverview: HouseholdLoader<IChoreOverview> = (household, signal) =>
  ChoreService.overview(household.id, signal);

/** Owns the chores page's resource: every chore and what is due, and the writes that change them. */
export function useChoreOverviewController() {
  const { household, write, promise, refresh, isRefreshing } =
    useHouseholdResource("chore-overview", loadOverview);
  const id = household.id;

  return {
    promise,
    refresh,
    isRefreshing,
    create: (input: IChoreInput) => write(() => ChoreService.create(id, input)),
    update: (choreId: string, input: IChoreInput) =>
      write(() => ChoreService.update(id, choreId, input)),
    archive: (choreId: string) =>
      write(() => ChoreService.archive(id, choreId)),
    ...occurrenceCommands(id, write),
  };
}

export type ChoreOverviewStore = ReturnType<typeof useChoreOverviewController>;
