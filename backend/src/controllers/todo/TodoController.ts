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
  type IdParams,
} from "../../middleware";
import type { ITodoItem, ITodoList } from "../../models/todo";
import {
  todoInputSchema,
  todoListInputSchema,
  todoUpdateSchema,
} from "../../services/todo";
import { unwrap } from "../../utils/unwrap";
import type { ITodoService } from "./types";

@Controller("/api/todos")
@Protected()
export class TodoController {
  constructor(private readonly todos: ITodoService) {}

  private get current(): RequestContext {
    return RequestContext.current;
  }

  private get id(): string {
    return this.current.validatedParams<IdParams>().id;
  }

  @Get("", [validateHouseholdHeader])
  async list(): Promise<ITodoItem[]> {
    return unwrap(
      await this.todos.list(
        this.current.user.id,
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Get("/lists", [validateHouseholdHeader])
  async listLists(): Promise<ITodoList[]> {
    return unwrap(
      await this.todos.listLists(
        this.current.user.id,
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Post(
    "/lists",
    [validateHouseholdHeader, validateBody(todoListInputSchema)],
    {
      status: HttpStatus.Created,
    },
  )
  async createList(): Promise<ITodoList> {
    return unwrap(
      await this.todos.createList(
        this.current.user.id,
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Patch("/lists/:id", [
    validateHouseholdHeader,
    validateParams(idParamsSchema),
    validateBody(todoListInputSchema),
  ])
  async renameList(): Promise<ITodoList> {
    return unwrap(
      await this.todos.renameList(
        this.current.user.id,
        this.id,
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Delete("/lists/:id", [
    validateHouseholdHeader,
    validateParams(idParamsSchema),
  ])
  async deleteList(): Promise<void> {
    unwrap(
      await this.todos.deleteList(
        this.current.user.id,
        this.id,
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Post("", [validateHouseholdHeader, validateBody(todoInputSchema)], {
    status: HttpStatus.Created,
  })
  async create(): Promise<ITodoItem> {
    return unwrap(
      await this.todos.create(
        this.current.user.id,
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Patch("/:id", [
    validateHouseholdHeader,
    validateParams(idParamsSchema),
    validateBody(todoUpdateSchema),
  ])
  async update(): Promise<ITodoItem> {
    return unwrap(
      await this.todos.update(
        this.current.user.id,
        this.id,
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Delete("/:id", [validateHouseholdHeader, validateParams(idParamsSchema)])
  async remove(): Promise<void> {
    unwrap(
      await this.todos.delete(
        this.current.user.id,
        this.id,
        this.current.expectedHouseholdId,
      ),
    );
  }
}
