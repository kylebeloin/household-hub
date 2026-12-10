import type { z } from "zod";
import {
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  Protected,
} from "../../decorators";
import { HttpStatus, RequestContext } from "../../http";
import {
  idParamsSchema,
  validateBody,
  validateHouseholdHeader,
  validateParams,
  validateQuery,
  type IdParams,
} from "../../middleware";
import type {
  IGroceryItem,
  IGroceryList,
  IGroceryListDetail,
} from "../../models/grocery";
import {
  groceryItemInputSchema,
  groceryItemUpdateSchema,
  groceryListInputSchema,
  groceryListQuerySchema,
  groceryListUpdateSchema,
} from "../../services/grocery";
import { unwrap } from "../../utils/unwrap";
import { itemParamsSchema, type ItemParams } from "./schemas";
import type { IGroceryService } from "./types";

const withId = [validateHouseholdHeader, validateParams(idParamsSchema)];
const withItem = [validateHouseholdHeader, validateParams(itemParamsSchema)];

@Controller("/api/grocery-lists")
@Protected()
export class GroceryController {
  constructor(private readonly groceries: IGroceryService) {}

  private get current(): RequestContext {
    return RequestContext.current;
  }

  private get id(): string {
    return this.current.validatedParams<IdParams>().id;
  }

  private get item(): ItemParams {
    return this.current.validatedParams<ItemParams>();
  }

  @Get("", [validateHouseholdHeader, validateQuery(groceryListQuerySchema)])
  async search(): Promise<IGroceryList[]> {
    return unwrap(
      await this.groceries.search(
        this.current.user.id,
        this.current.validatedQuery<z.infer<typeof groceryListQuerySchema>>(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Get("/tags", [validateHouseholdHeader])
  async tags(): Promise<string[]> {
    return unwrap(
      await this.groceries.tags(
        this.current.user.id,
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Get("/:id", withId)
  async get(): Promise<IGroceryListDetail> {
    return unwrap(
      await this.groceries.get(
        this.current.user.id,
        this.id,
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Post("", [validateHouseholdHeader, validateBody(groceryListInputSchema)], {
    status: HttpStatus.Created,
  })
  async createList(): Promise<IGroceryListDetail> {
    return unwrap(
      await this.groceries.createList(
        this.current.user.id,
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Patch("/:id", [...withId, validateBody(groceryListUpdateSchema)])
  async updateList(): Promise<IGroceryListDetail> {
    return unwrap(
      await this.groceries.updateList(
        this.current.user.id,
        this.id,
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Delete("/:id", withId)
  async deleteList(): Promise<void> {
    unwrap(
      await this.groceries.deleteList(
        this.current.user.id,
        this.id,
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Post("/:id/items", [...withId, validateBody(groceryItemInputSchema)], {
    status: HttpStatus.Created,
  })
  async createItem(): Promise<IGroceryItem> {
    return unwrap(
      await this.groceries.createItem(
        this.current.user.id,
        this.id,
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Patch("/:id/items/:itemId", [
    ...withItem,
    validateBody(groceryItemUpdateSchema),
  ])
  async updateItem(): Promise<IGroceryItem> {
    const { id, itemId } = this.item;
    return unwrap(
      await this.groceries.updateItem(
        this.current.user.id,
        id,
        itemId,
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Delete("/:id/items/:itemId", withItem)
  async deleteItem(): Promise<void> {
    const { id, itemId } = this.item;
    unwrap(
      await this.groceries.deleteItem(
        this.current.user.id,
        id,
        itemId,
        this.current.expectedHouseholdId,
      ),
    );
  }
}
