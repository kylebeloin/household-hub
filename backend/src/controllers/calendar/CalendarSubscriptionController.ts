import type { z } from "zod";
import { Controller, Get, Post, Protected } from "../../decorators";
import { HttpStatus, RequestContext } from "../../http";
import {
  idParamsSchema,
  validateBody,
  validateHouseholdHeader,
  validateParams,
  type IdParams,
} from "../../middleware";
import type { ICalendar, ICalendarSubscription } from "../../models/calendar";
import { calendarSubscriptionInputSchema } from "../../services/calendar";
import { unwrap } from "../../utils/unwrap";
import type { ICalendarSubscriptionService } from "./types";

/** Calendars mirrored from iCalendar feeds. Removing one goes through `DELETE /api/calendars/:id`. */
@Controller("/api/calendar-subscriptions")
@Protected()
export class CalendarSubscriptionController {
  constructor(private readonly subscriptions: ICalendarSubscriptionService) {}

  private get current(): RequestContext {
    return RequestContext.current;
  }

  @Get("", [validateHouseholdHeader])
  async list(): Promise<ICalendarSubscription[]> {
    return unwrap(
      await this.subscriptions.list(
        this.current.user.id,
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Post(
    "",
    [validateHouseholdHeader, validateBody(calendarSubscriptionInputSchema)],
    { status: HttpStatus.Created },
  )
  async create(): Promise<{
    calendar: ICalendar;
    subscription: ICalendarSubscription;
  }> {
    return unwrap(
      await this.subscriptions.create(
        this.current.user.id,
        this.current.validatedBody<
          z.infer<typeof calendarSubscriptionInputSchema>
        >(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Post("/:id/sync", [validateHouseholdHeader, validateParams(idParamsSchema)])
  async sync(): Promise<ICalendarSubscription> {
    return unwrap(
      await this.subscriptions.sync(
        this.current.user.id,
        this.current.validatedParams<IdParams>().id,
        this.current.expectedHouseholdId,
      ),
    );
  }
}
