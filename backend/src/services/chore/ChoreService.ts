import { randomUUID } from "node:crypto";
import { ChoreOccurrenceStatus, type IChoreInput } from "../../models/chore";
import type { IChorePlanner, IChoreRepository } from "../../repositories/chore";
import { chorePlanner } from "./chorePlanner";

export class ChoreService {
  constructor(
    private readonly repository: IChoreRepository,
    private readonly planner: IChorePlanner = chorePlanner,
  ) {}

  list(actorId: string, expectedHouseholdId?: string) {
    return this.repository.list(actorId, expectedHouseholdId);
  }

  create(actorId: string, input: IChoreInput, expectedHouseholdId?: string) {
    return this.repository.create(
      actorId,
      randomUUID(),
      input,
      this.planner,
      expectedHouseholdId,
    );
  }

  update(
    actorId: string,
    id: string,
    input: IChoreInput,
    expectedHouseholdId?: string,
  ) {
    return this.repository.update(
      actorId,
      id,
      input,
      this.planner,
      expectedHouseholdId,
    );
  }

  archive(actorId: string, id: string, expectedHouseholdId?: string) {
    return this.repository.archive(actorId, id, expectedHouseholdId);
  }

  due(actorId: string, expectedHouseholdId?: string, includeCompleted = false) {
    return this.repository.due(actorId, expectedHouseholdId, includeCompleted);
  }

  complete(
    actorId: string,
    occurrenceId: string,
    expectedHouseholdId?: string,
  ) {
    return this.repository.resolve(
      actorId,
      occurrenceId,
      ChoreOccurrenceStatus.Done,
      this.planner,
      expectedHouseholdId,
    );
  }

  skip(actorId: string, occurrenceId: string, expectedHouseholdId?: string) {
    return this.repository.resolve(
      actorId,
      occurrenceId,
      ChoreOccurrenceStatus.Skipped,
      this.planner,
      expectedHouseholdId,
    );
  }

  reopen(actorId: string, occurrenceId: string, expectedHouseholdId?: string) {
    return this.repository.reopen(actorId, occurrenceId, expectedHouseholdId);
  }

  history(actorId: string, choreId: string, expectedHouseholdId?: string) {
    return this.repository.history(actorId, choreId, expectedHouseholdId);
  }
}
