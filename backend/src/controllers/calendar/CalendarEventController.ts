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
import type {
  CalendarEvent,
  CalendarEventOccurrence,
} from "../../models/calendar";
import {
  calendarEventInputSchema,
  calendarEventRangeSchema,
  occurrenceInputSchema,
} from "../../services/calendar";
import { unwrap } from "../../utils/unwrap";
import { occurrenceParamsSchema, type OccurrenceParams } from "./schemas";
import type { ICalendarEventService } from "./types";

const withId = [validateHouseholdHeader, validateParams(idParamsSchema)];
const withOccurrence = [
  validateHouseholdHeader,
  validateParams(occurrenceParamsSchema),
];

@Controller("/api/events")
@Protected()
export class CalendarEventController {
  constructor(private readonly events: ICalendarEventService) {}

  private get current(): RequestContext {
    return RequestContext.current;
  }

  private get id(): string {
    return this.current.validatedParams<IdParams>().id;
  }

  private get occurrence(): OccurrenceParams {
    return this.current.validatedParams<OccurrenceParams>();
  }

  @Get("", [validateHouseholdHeader, validateQuery(calendarEventRangeSchema)])
  async list(): Promise<CalendarEventOccurrence[]> {
    return unwrap(
      await this.events.list(
        this.current.user.id,
        this.current.validatedQuery<z.infer<typeof calendarEventRangeSchema>>(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Get("/:id", withId)
  async get(): Promise<CalendarEvent> {
    return unwrap(
      await this.events.get(
        this.current.user.id,
        this.id,
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Post("", [validateHouseholdHeader, validateBody(calendarEventInputSchema)], {
    status: HttpStatus.Created,
  })
  async create(): Promise<CalendarEvent> {
    return unwrap(
      await this.events.create(
        this.current.user.id,
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Put("/:id", [...withId, validateBody(calendarEventInputSchema)])
  async replace(): Promise<CalendarEvent> {
    return unwrap(
      await this.events.replace(
        this.current.user.id,
        this.id,
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Delete("/:id", withId)
  async remove(): Promise<void> {
    unwrap(
      await this.events.delete(
        this.current.user.id,
        this.id,
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Put("/:id/occurrences/:originalStart", [
    ...withOccurrence,
    validateBody(occurrenceInputSchema),
  ])
  async updateOccurrence(): Promise<CalendarEventOccurrence> {
    const { id, originalStart } = this.occurrence;
    return unwrap(
      await this.events.updateOccurrence(
        this.current.user.id,
        id,
        originalStart,
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Delete("/:id/occurrences/:originalStart", withOccurrence)
  async cancelOccurrence(): Promise<void> {
    const { id, originalStart } = this.occurrence;
    unwrap(
      await this.events.cancelOccurrence(
        this.current.user.id,
        id,
        originalStart,
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Put("/:id/following/:originalStart", [
    ...withOccurrence,
    validateBody(calendarEventInputSchema),
  ])
  async replaceFollowing(): Promise<CalendarEvent> {
    const { id, originalStart } = this.occurrence;
    return unwrap(
      await this.events.replaceFollowing(
        this.current.user.id,
        id,
        originalStart,
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Delete("/:id/following/:originalStart", withOccurrence)
  async deleteFollowing(): Promise<void> {
    const { id, originalStart } = this.occurrence;
    unwrap(
      await this.events.deleteFollowing(
        this.current.user.id,
        id,
        originalStart,
        this.current.expectedHouseholdId,
      ),
    );
  }
}
