import { z } from "zod";
import {
  groceryItemSchema,
  groceryListDetailSchema,
  groceryListSchema,
  type IGroceryItem,
  type IGroceryItemInput,
  type IGroceryItemUpdate,
  type IGroceryList,
  type IGroceryListDetail,
  type IGroceryListInput,
  type IGroceryListUpdate,
} from "../../models";
import { HttpStatus } from "../../utils/http";
import { readJson } from "../../utils/validation";
import { householdRequest } from "../household";
import type { IGroceryOverview } from "./IGroceryOverview";
import type { IGrocerySearch } from "./IGrocerySearch";

const basePath = "/api/grocery-lists";
const listsSchema = z.array(groceryListSchema);
const tagsSchema = z.array(z.string());

const listPath = (id: string) => `${basePath}/${encodeURIComponent(id)}`;
const itemPath = (listId: string, id: string) =>
  `${listPath(listId)}/items/${encodeURIComponent(id)}`;

export class GroceryService {
  /** Lists newest first; completed lists by when they were completed. */
  static async search(
    householdId: string,
    search: IGrocerySearch,
    signal?: AbortSignal,
  ): Promise<IGroceryList[]> {
    const params = new URLSearchParams({ status: search.status });
    if (search.q) params.set("q", search.q);
    if (search.tag) params.set("tag", search.tag);
    const response = await householdRequest(
      `${basePath}?${params}`,
      HttpStatus.Ok,
      householdId,
      { signal },
    );
    return readJson(response, listsSchema);
  }

  /** Open lists, past trips matching `query` (all recent ones when empty) and the tags in use. */
  static async overview(
    householdId: string,
    query: string,
    signal?: AbortSignal,
  ): Promise<IGroceryOverview> {
    const [open, completed, tags] = await Promise.all([
      GroceryService.search(householdId, { status: "open" }, signal),
      GroceryService.search(
        householdId,
        { status: "completed", q: query },
        signal,
      ),
      householdRequest(`${basePath}/tags`, HttpStatus.Ok, householdId, {
        signal,
      }).then((response) => readJson(response, tagsSchema)),
    ]);
    return { open, completed, tags };
  }

  static async get(
    householdId: string,
    id: string,
    signal?: AbortSignal,
  ): Promise<IGroceryListDetail> {
    const response = await householdRequest(
      listPath(id),
      HttpStatus.Ok,
      householdId,
      { signal },
    );
    return readJson(response, groceryListDetailSchema);
  }

  static async createList(
    householdId: string,
    input: IGroceryListInput,
  ): Promise<IGroceryListDetail> {
    return readJson(
      await householdRequest(basePath, HttpStatus.Created, householdId, {
        method: "POST",
        body: JSON.stringify(input),
      }),
      groceryListDetailSchema,
    );
  }

  static async updateList(
    householdId: string,
    id: string,
    input: IGroceryListUpdate,
  ): Promise<IGroceryListDetail> {
    return readJson(
      await householdRequest(listPath(id), HttpStatus.Ok, householdId, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
      groceryListDetailSchema,
    );
  }

  static async removeList(householdId: string, id: string): Promise<void> {
    await householdRequest(listPath(id), HttpStatus.NoContent, householdId, {
      method: "DELETE",
    });
  }

  static async createItem(
    householdId: string,
    listId: string,
    input: IGroceryItemInput,
  ): Promise<IGroceryItem> {
    return readJson(
      await householdRequest(
        `${listPath(listId)}/items`,
        HttpStatus.Created,
        householdId,
        { method: "POST", body: JSON.stringify(input) },
      ),
      groceryItemSchema,
    );
  }

  static async updateItem(
    householdId: string,
    listId: string,
    id: string,
    input: IGroceryItemUpdate,
  ): Promise<IGroceryItem> {
    return readJson(
      await householdRequest(itemPath(listId, id), HttpStatus.Ok, householdId, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
      groceryItemSchema,
    );
  }

  static async removeItem(
    householdId: string,
    listId: string,
    id: string,
  ): Promise<void> {
    await householdRequest(
      itemPath(listId, id),
      HttpStatus.NoContent,
      householdId,
      { method: "DELETE" },
    );
  }
}
