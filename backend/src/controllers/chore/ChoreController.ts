import type { z } from "zod";
import {
  Controller,
  Delete,
  Get,
  Post,
  Protected,
  Put,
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
import type { IChore, IChoreOccurrence, IDueChore } from "../../models/chore";
import { choreInputSchema } from "../../services/chore";
import { unwrap } from "../../utils/unwrap";
import { dueQuerySchema } from "./schemas";
import type { IChoreService } from "./types";

const withId = [validateHouseholdHeader, validateParams(idParamsSchema)];

@Controller("/api/chores")
@Protected()
export class ChoreController {
  constructor(private readonly chores: IChoreService) {}

  private get current(): RequestContext {
    return RequestContext.current;
  }

  private get id(): string {
    return this.current.validatedParams<IdParams>().id;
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

  @Get("/due", [validateHouseholdHeader, validateQuery(dueQuerySchema)])
  async due(): Promise<IDueChore[]> {
    const { includeCompleted } =
      this.current.validatedQuery<z.infer<typeof dueQuerySchema>>();
    return unwrap(
      await this.chores.due(
        this.current.user.id,
        this.current.expectedHouseholdId,
        includeCompleted,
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

  @Put("/:id", [...withId, validateBody(choreInputSchema)])
  async update(): Promise<IChore> {
    return unwrap(
      await this.chores.update(
        this.current.user.id,
        this.id,
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Delete("/:id", withId)
  async archive(): Promise<void> {
    unwrap(
      await this.chores.archive(
        this.current.user.id,
        this.id,
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Get("/:id/history", withId)
  async history(): Promise<IChoreOccurrence[]> {
    return unwrap(
      await this.chores.history(
        this.current.user.id,
        this.id,
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Post("/occurrences/:id/complete", withId)
  async complete(): Promise<IChoreOccurrence> {
    return unwrap(
      await this.chores.complete(
        this.current.user.id,
        this.id,
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Post("/occurrences/:id/skip", withId)
  async skip(): Promise<IChoreOccurrence> {
    return unwrap(
      await this.chores.skip(
        this.current.user.id,
        this.id,
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Post("/occurrences/:id/reopen", withId)
  async reopen(): Promise<IChoreOccurrence> {
    return unwrap(
      await this.chores.reopen(
        this.current.user.id,
        this.id,
        this.current.expectedHouseholdId,
      ),
    );
  }
}
