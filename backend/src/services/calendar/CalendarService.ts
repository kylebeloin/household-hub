import { randomUUID } from "node:crypto";
import type { ICalendarInput, ICalendarUpdate } from "../../models/calendar";
import type { ICalendarRepository } from "../../repositories/calendar";

export class CalendarService {
  constructor(private readonly repository: ICalendarRepository) {}

  list(actorId: string, expectedHouseholdId?: string) {
    return this.repository.list(actorId, expectedHouseholdId);
  }

  create(actorId: string, input: ICalendarInput, expectedHouseholdId?: string) {
    return this.repository.create(
      actorId,
      randomUUID(),
      input,
      expectedHouseholdId,
    );
  }

  update(
    actorId: string,
    id: string,
    input: ICalendarUpdate,
    expectedHouseholdId?: string,
  ) {
    return this.repository.update(actorId, id, input, expectedHouseholdId);
  }

  delete(actorId: string, id: string, expectedHouseholdId?: string) {
    return this.repository.delete(actorId, id, expectedHouseholdId);
  }
}
