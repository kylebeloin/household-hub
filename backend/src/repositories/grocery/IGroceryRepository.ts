import type { DomainError } from "../../errors";
import type {
  IGroceryItem,
  IGroceryItemInput,
  IGroceryItemUpdate,
  IGroceryList,
  IGroceryListDetail,
  IGroceryListInput,
  IGroceryListQuery,
  IGroceryListUpdate,
} from "../../models/grocery";
import type { Result } from "../../utils/types";

/** Items of a completed list are read-only; the list's name, tag and completion stay editable. */
export interface IGroceryRepository {
  /** Newest first: open lists by creation, completed lists by completion. */
  search(
    actorId: string,
    query: IGroceryListQuery,
    expectedHouseholdId?: string,
  ): Promise<Result<IGroceryList[], DomainError>>;
  /** The household's tags, most recently used first. */
  tags(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<string[], DomainError>>;
  get(
    actorId: string,
    id: string,
    expectedHouseholdId?: string,
  ): Promise<Result<IGroceryListDetail, DomainError>>;
  createList(
    actorId: string,
    id: string,
    data: IGroceryListInput,
    expectedHouseholdId?: string,
  ): Promise<Result<IGroceryListDetail, DomainError>>;
  updateList(
    actorId: string,
    id: string,
    data: IGroceryListUpdate,
    expectedHouseholdId?: string,
  ): Promise<Result<IGroceryListDetail, DomainError>>;
  deleteList(
    actorId: string,
    id: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>>;
  createItem(
    actorId: string,
    listId: string,
    id: string,
    data: IGroceryItemInput,
    expectedHouseholdId?: string,
  ): Promise<Result<IGroceryItem, DomainError>>;
  updateItem(
    actorId: string,
    listId: string,
    id: string,
    data: IGroceryItemUpdate,
    expectedHouseholdId?: string,
  ): Promise<Result<IGroceryItem, DomainError>>;
  deleteItem(
    actorId: string,
    listId: string,
    id: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>>;
}
