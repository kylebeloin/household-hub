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
import type { ITodoItem } from "../../models/todo";
import {
  todoInputSchema,
  todoQuerySchema,
  todoUpdateSchema,
} from "../../services/todo";
import { unwrap } from "../../utils/unwrap";
import type { ITodoService } from "./types";

function todoId(request: Request): string {
  const parsed = z.uuid().safeParse(request.params.id);
  if (!parsed.success) throw new HttpBadRequest();
  return parsed.data.toLowerCase();
}

@Controller("/api/todos")
@Protected()
export class TodoController {
  constructor(private readonly todos: ITodoService) {}

  private get current(): RequestContext {
    return RequestContext.current;
  }

  @Get("", [validateHouseholdHeader])
  async list(request: Request): Promise<ITodoItem[]> {
    const filters = todoQuerySchema.safeParse(request.query);
    if (!filters.success) throw new HttpBadRequest();
    return unwrap(
      await this.todos.list(
        this.current.user.id,
        filters.data,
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

  @Patch("/:id", [validateHouseholdHeader, validateBody(todoUpdateSchema)])
  async update(request: Request): Promise<ITodoItem> {
    return unwrap(
      await this.todos.update(
        this.current.user.id,
        todoId(request),
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Delete("/:id", [validateHouseholdHeader])
  async remove(request: Request): Promise<void> {
    unwrap(
      await this.todos.delete(
        this.current.user.id,
        todoId(request),
        this.current.expectedHouseholdId,
      ),
    );
  }
}
