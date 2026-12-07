import type { Request } from "express";
import { z } from "zod";
import {
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  Protected,
} from "../../decorators";
import { HttpBadRequest, HttpStatus, RequestContext } from "../../http";
import { validateBody, validateHouseholdHeader } from "../../middleware";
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
import type { IGroceryService } from "./types";

function routeUuid(request: Request, name: "id" | "itemId"): string {
  const parsed = z.uuid().safeParse(request.params[name]);
  if (!parsed.success) throw new HttpBadRequest();
  return parsed.data.toLowerCase();
}

@Controller("/api/grocery-lists")
@Protected()
export class GroceryController {
  constructor(private readonly groceries: IGroceryService) {}

  private get current(): RequestContext {
    return RequestContext.current;
  }

  @Get("", [validateHouseholdHeader])
  async search(request: Request): Promise<IGroceryList[]> {
    const query = groceryListQuerySchema.safeParse(request.query);
    if (!query.success) throw new HttpBadRequest();
    return unwrap(
      await this.groceries.search(
        this.current.user.id,
        query.data,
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

  @Get("/:id", [validateHouseholdHeader])
  async get(request: Request): Promise<IGroceryListDetail> {
    return unwrap(
      await this.groceries.get(
        this.current.user.id,
        routeUuid(request, "id"),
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

  @Patch("/:id", [
    validateHouseholdHeader,
    validateBody(groceryListUpdateSchema),
  ])
  async updateList(request: Request): Promise<IGroceryListDetail> {
    return unwrap(
      await this.groceries.updateList(
        this.current.user.id,
        routeUuid(request, "id"),
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Delete("/:id", [validateHouseholdHeader])
  async deleteList(request: Request): Promise<void> {
    unwrap(
      await this.groceries.deleteList(
        this.current.user.id,
        routeUuid(request, "id"),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Post(
    "/:id/items",
    [validateHouseholdHeader, validateBody(groceryItemInputSchema)],
    { status: HttpStatus.Created },
  )
  async createItem(request: Request): Promise<IGroceryItem> {
    return unwrap(
      await this.groceries.createItem(
        this.current.user.id,
        routeUuid(request, "id"),
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Patch("/:id/items/:itemId", [
    validateHouseholdHeader,
    validateBody(groceryItemUpdateSchema),
  ])
  async updateItem(request: Request): Promise<IGroceryItem> {
    return unwrap(
      await this.groceries.updateItem(
        this.current.user.id,
        routeUuid(request, "id"),
        routeUuid(request, "itemId"),
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Delete("/:id/items/:itemId", [validateHouseholdHeader])
  async deleteItem(request: Request): Promise<void> {
    unwrap(
      await this.groceries.deleteItem(
        this.current.user.id,
        routeUuid(request, "id"),
        routeUuid(request, "itemId"),
        this.current.expectedHouseholdId,
      ),
    );
  }
}
