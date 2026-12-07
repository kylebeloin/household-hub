import type { Request } from "express";
import {
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  Protected,
} from "../../decorators";
import { HttpStatus, RequestContext } from "../../http";
import { validateBody, validateHouseholdHeader } from "../../middleware";
import type { ICalendar } from "../../models/calendar";
import {
  calendarInputSchema,
  calendarUpdateSchema,
} from "../../services/calendar";
import { unwrap } from "../../utils/unwrap";
import { routeId } from "./routeParams";
import type { ICalendarService } from "./types";

@Controller("/api/calendars")
@Protected()
export class CalendarController {
  constructor(private readonly calendars: ICalendarService) {}

  private get current(): RequestContext {
    return RequestContext.current;
  }

  @Get("", [validateHouseholdHeader])
  async list(): Promise<ICalendar[]> {
    return unwrap(
      await this.calendars.list(
        this.current.user.id,
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Post("", [validateHouseholdHeader, validateBody(calendarInputSchema)], {
    status: HttpStatus.Created,
  })
  async create(): Promise<ICalendar> {
    return unwrap(
      await this.calendars.create(
        this.current.user.id,
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Patch("/:id", [validateHouseholdHeader, validateBody(calendarUpdateSchema)])
  async update(request: Request): Promise<ICalendar> {
    return unwrap(
      await this.calendars.update(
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
      await this.calendars.delete(
        this.current.user.id,
        routeId(request),
        this.current.expectedHouseholdId,
      ),
    );
  }
}
