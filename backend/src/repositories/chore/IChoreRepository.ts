import type { DomainError } from "../../errors";
import type {
  IChore,
  IChoreInput,
  IChoreOccurrence,
  IDueChore,
} from "../../models/chore";
import type { Result } from "../../utils/types";
import type { IChorePlanner } from "./IChorePlanner";

/** Chores of the actor's household. Each chore has at most one open occurrence. */
export interface IChoreRepository {
  /** Active chores, by title, with their open occurrence. */
  list(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<IChore[], DomainError>>;
  create(
    actorId: string,
    id: string,
    data: IChoreInput,
    planner: IChorePlanner,
    expectedHouseholdId?: string,
  ): Promise<Result<IChore, DomainError>>;
  /** Replaces the chore and replans its open occurrence. */
  update(
    actorId: string,
    id: string,
    data: IChoreInput,
    planner: IChorePlanner,
    expectedHouseholdId?: string,
  ): Promise<Result<IChore, DomainError>>;
  /** Hides the chore and drops its open occurrence; history stays. */
  archive(
    actorId: string,
    id: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>>;
  /** Open occurrences due now, optionally including chores completed today in the household's zone. */
  due(
    actorId: string,
    expectedHouseholdId?: string,
    includeCompleted?: boolean,
  ): Promise<Result<IDueChore[], DomainError>>;
  /** Marks an open occurrence done or skipped and opens the next one. */
  resolve(
    actorId: string,
    occurrenceId: string,
    status: "done" | "skipped",
    planner: IChorePlanner,
    expectedHouseholdId?: string,
  ): Promise<Result<IChoreOccurrence, DomainError>>;
  /** Undoes the chore's latest resolution, dropping the occurrence it opened. */
  reopen(
    actorId: string,
    occurrenceId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<IChoreOccurrence, DomainError>>;
  /** Done and skipped occurrences, most recent first. */
  history(
    actorId: string,
    choreId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<IChoreOccurrence[], DomainError>>;
}
