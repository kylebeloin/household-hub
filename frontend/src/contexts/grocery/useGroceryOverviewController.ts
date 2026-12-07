import type {
  IGroceryList,
  IGroceryListDetail,
  IGroceryListInput,
} from "../../models";
import { GroceryService } from "../../services/grocery";
import { useHouseholdResource } from "../household";

/** Owns the groceries overview for one past-trip search, and creating lists. */
export function useGroceryOverviewController(query: string) {
  const { household, write, promise, refresh, isRefreshing } =
    useHouseholdResource(
      "grocery-overview",
      (current, signal) => GroceryService.overview(current.id, query, signal),
      query,
    );
  const id = household.id;

  /** Runs `work` as a write and resolves to the new list's id. */
  async function createWith(
    work: () => Promise<IGroceryListDetail>,
  ): Promise<string> {
    const created = work();
    await write(() => created);
    return (await created).id;
  }

  const create = (input: IGroceryListInput) =>
    createWith(() => GroceryService.createList(id, input));

  return {
    promise,
    refresh,
    isRefreshing,
    create,
    /** A new open list with `list`'s name, tag and items, unchecked. */
    copy: (list: IGroceryList) =>
      create({ name: list.name, tag: list.tag, copyFromId: list.id }),
    /** Copies the latest completed list with `tag`, or starts an empty one when there is none. */
    startFromTag: (tag: string) =>
      createWith(async () => {
        const [latest] = await GroceryService.search(id, {
          status: "completed",
          tag,
        });
        return GroceryService.createList(
          id,
          latest
            ? { name: latest.name, tag, copyFromId: latest.id }
            : { name: tag, tag },
        );
      }),
  };
}

export type GroceryOverviewStore = ReturnType<
  typeof useGroceryOverviewController
>;
