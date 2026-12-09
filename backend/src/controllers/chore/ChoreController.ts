import type { Request } from "express";
import { z } from "zod";
import {
  Controller,
  Delete,
  Get,
  Post,
  Protected,
  Put,
} from "../../decorators";
import { HttpBadRequest, HttpStatus, RequestContext } from "../../http";
import { validateBody, validateHouseholdHeader } from "../../middleware";
import type { IChore, IChoreOccurrence, IDueChore } from "../../models/chore";
import { choreInputSchema } from "../../services/chore";
import { unwrap } from "../../utils/unwrap";
import type { IChoreService } from "./types";

function routeId(request: Request): string {
  const parsed = z.uuid().safeParse(request.params.id);
  if (!parsed.success) throw new HttpBadRequest();
  return parsed.data.toLowerCase();
}

@Controller("/api/chores")
@Protected()
export class ChoreController {
  constructor(private readonly chores: IChoreService) {}

  private get current(): RequestContext {
    return RequestContext.current;
  }

  @Get("", [validateHouseholdHeader])
  async list(): Promise<IChore[]> {
    return unwrap(
      await this.chores.list(
        this.current.user.id,
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Get("/due", [validateHouseholdHeader])
  async due(request: Request): Promise<IDueChore[]> {
    const includeCompleted = z
      .enum(["true", "false"])
      .optional()
      .safeParse(request.query.includeCompleted);
    if (!includeCompleted.success) throw new HttpBadRequest();
    return unwrap(
      await this.chores.due(
        this.current.user.id,
        this.current.expectedHouseholdId,
        includeCompleted.data === "true",
      ),
    );
  }

  @Post("", [validateHouseholdHeader, validateBody(choreInputSchema)], {
    status: HttpStatus.Created,
  })
  async create(): Promise<IChore> {
    return unwrap(
      await this.chores.create(
        this.current.user.id,
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Put("/:id", [validateHouseholdHeader, validateBody(choreInputSchema)])
  async update(request: Request): Promise<IChore> {
    return unwrap(
      await this.chores.update(
        this.current.user.id,
        routeId(request),
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Delete("/:id", [validateHouseholdHeader])
  async archive(request: Request): Promise<void> {
    unwrap(
      await this.chores.archive(
        this.current.user.id,
        routeId(request),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Get("/:id/history", [validateHouseholdHeader])
  async history(request: Request): Promise<IChoreOccurrence[]> {
    return unwrap(
      await this.chores.history(
        this.current.user.id,
        routeId(request),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Post("/occurrences/:id/complete", [validateHouseholdHeader])
  async complete(request: Request): Promise<IChoreOccurrence> {
    return unwrap(
      await this.chores.complete(
        this.current.user.id,
        routeId(request),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Post("/occurrences/:id/skip", [validateHouseholdHeader])
  async skip(request: Request): Promise<IChoreOccurrence> {
    return unwrap(
      await this.chores.skip(
        this.current.user.id,
        routeId(request),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Post("/occurrences/:id/reopen", [validateHouseholdHeader])
  async reopen(request: Request): Promise<IChoreOccurrence> {
    return unwrap(
      await this.chores.reopen(
        this.current.user.id,
        routeId(request),
        this.current.expectedHouseholdId,
      ),
    );
  }
}
