import type { Request } from "express";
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
import { routeId, routeOriginalStart } from "./routeParams";
import type { ICalendarEventService } from "./types";

@Controller("/api/events")
@Protected()
export class CalendarEventController {
  constructor(private readonly events: ICalendarEventService) {}

  private get current(): RequestContext {
    return RequestContext.current;
  }

  @Get("", [validateHouseholdHeader])
  async list(request: Request): Promise<CalendarEventOccurrence[]> {
    const range = calendarEventRangeSchema.safeParse(request.query);
    if (!range.success) throw new HttpBadRequest();
    return unwrap(
      await this.events.list(
        this.current.user.id,
        range.data,
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Get("/:id", [validateHouseholdHeader])
  async get(request: Request): Promise<CalendarEvent> {
    return unwrap(
      await this.events.get(
        this.current.user.id,
        routeId(request),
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

  @Put("/:id", [
    validateHouseholdHeader,
    validateBody(calendarEventInputSchema),
  ])
  async replace(request: Request): Promise<CalendarEvent> {
    return unwrap(
      await this.events.replace(
        this.current.user.id,
        routeId(request),
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Delete("/:id", [validateHouseholdHeader])
  async remove(request: Request): Promise<void> {
    unwrap(
      await this.events.delete(
        this.current.user.id,
        routeId(request),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Put("/:id/occurrences/:originalStart", [
    validateHouseholdHeader,
    validateBody(occurrenceInputSchema),
  ])
  async updateOccurrence(request: Request): Promise<CalendarEventOccurrence> {
    return unwrap(
      await this.events.updateOccurrence(
        this.current.user.id,
        routeId(request),
        routeOriginalStart(request),
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Delete("/:id/occurrences/:originalStart", [validateHouseholdHeader])
  async cancelOccurrence(request: Request): Promise<void> {
    unwrap(
      await this.events.cancelOccurrence(
        this.current.user.id,
        routeId(request),
        routeOriginalStart(request),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Put("/:id/following/:originalStart", [
    validateHouseholdHeader,
    validateBody(calendarEventInputSchema),
  ])
  async replaceFollowing(request: Request): Promise<CalendarEvent> {
    return unwrap(
      await this.events.replaceFollowing(
        this.current.user.id,
        routeId(request),
        routeOriginalStart(request),
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Delete("/:id/following/:originalStart", [validateHouseholdHeader])
  async deleteFollowing(request: Request): Promise<void> {
    unwrap(
      await this.events.deleteFollowing(
        this.current.user.id,
        routeId(request),
        routeOriginalStart(request),
        this.current.expectedHouseholdId,
      ),
    );
  }
}
