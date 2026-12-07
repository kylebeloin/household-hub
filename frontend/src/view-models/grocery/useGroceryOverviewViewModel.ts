import { useNavigate } from "react-router";
import {
  useGroceryOverview,
  useGroceryOverviewStore,
} from "../../contexts/grocery";
import type { IGroceryList, IGroceryListInput } from "../../models";
import { groceryPath } from "./groceryPath";
import { useGroceryCommand } from "./useGroceryCommand";

/** The groceries page: open lists, past trips and starting a new list, which opens it. */
export function useGroceryOverviewViewModel() {
  const overview = useGroceryOverview();
  const store = useGroceryOverviewStore();
  const navigate = useNavigate();
  const { act, isPending } = useGroceryCommand(
    "We couldn't start this list. Please try again.",
  );

  const open = (id: string) => navigate(groceryPath(id));

  return {
    ...overview,
    isRefreshing: store.isRefreshing,
    refresh: store.refresh,
    disabled: isPending || store.isRefreshing,
    /** For a `Form`: throws on failure. */
    create: async (input: IGroceryListInput) => open(await store.create(input)),
    copy: (list: IGroceryList) => act(async () => open(await store.copy(list))),
    startFromTag: (tag: string) =>
      act(async () => open(await store.startFromTag(tag))),
  };
}
