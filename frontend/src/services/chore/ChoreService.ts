import { z } from "zod";
import {
  choreOccurrenceSchema,
  choreSchema,
  dueChoreSchema,
  type IChore,
  type IChoreInput,
  type IChoreOccurrence,
  type IDueChore,
} from "../../models";
import { HttpStatus } from "../../utils/http";
import { readJson } from "../../utils/validation";
import { householdRequest } from "../household";
import type { IChoreOverview } from "./IChoreOverview";

const basePath = "/api/chores";
const choresSchema = z.array(choreSchema);
const dueSchema = z.array(dueChoreSchema);
const occurrencesSchema = z.array(choreOccurrenceSchema);

const chorePath = (id: string) => `${basePath}/${encodeURIComponent(id)}`;
const occurrencePath = (id: string, action: string) =>
  `${basePath}/occurrences/${encodeURIComponent(id)}/${action}`;

export class ChoreService {
  /** Active chores, by title, each with its next occurrence. */
  static async list(
    householdId: string,
    signal?: AbortSignal,
  ): Promise<IChore[]> {
    const response = await householdRequest(
      basePath,
      HttpStatus.Ok,
      householdId,
      { signal },
    );
    return readJson(response, choresSchema);
  }

  /** Occurrences due now, optionally including chores completed today. */
  static async due(
    householdId: string,
    signal?: AbortSignal,
    includeCompleted = false,
  ): Promise<IDueChore[]> {
    const response = await householdRequest(
      `${basePath}/due${includeCompleted ? "?includeCompleted=true" : ""}`,
      HttpStatus.Ok,
      householdId,
      { signal },
    );
    return readJson(response, dueSchema);
  }

  static async overview(
    householdId: string,
    signal?: AbortSignal,
  ): Promise<IChoreOverview> {
    const [chores, due] = await Promise.all([
      ChoreService.list(householdId, signal),
      ChoreService.due(householdId, signal),
    ]);
    return { chores, due };
  }

  static async create(
    householdId: string,
    input: IChoreInput,
  ): Promise<IChore> {
    return readJson(
      await householdRequest(basePath, HttpStatus.Created, householdId, {
        method: "POST",
        body: JSON.stringify(input),
      }),
      choreSchema,
    );
  }

  static async update(
    householdId: string,
    id: string,
    input: IChoreInput,
  ): Promise<IChore> {
    return readJson(
      await householdRequest(chorePath(id), HttpStatus.Ok, householdId, {
        method: "PUT",
        body: JSON.stringify(input),
      }),
      choreSchema,
    );
  }

  static async archive(householdId: string, id: string): Promise<void> {
    await householdRequest(chorePath(id), HttpStatus.NoContent, householdId, {
      method: "DELETE",
    });
  }

  static async history(
    householdId: string,
    id: string,
    signal?: AbortSignal,
  ): Promise<IChoreOccurrence[]> {
    const response = await householdRequest(
      `${chorePath(id)}/history`,
      HttpStatus.Ok,
      householdId,
      { signal },
    );
    return readJson(response, occurrencesSchema);
  }

  private static async resolve(
    householdId: string,
    occurrenceId: string,
    action: "complete" | "skip" | "reopen",
  ): Promise<IChoreOccurrence> {
    return readJson(
      await householdRequest(
        occurrencePath(occurrenceId, action),
        HttpStatus.Ok,
        householdId,
        { method: "POST" },
      ),
      choreOccurrenceSchema,
    );
  }

  static complete(householdId: string, occurrenceId: string) {
    return ChoreService.resolve(householdId, occurrenceId, "complete");
  }

  static skip(householdId: string, occurrenceId: string) {
    return ChoreService.resolve(householdId, occurrenceId, "skip");
  }

  /** Undoes the chore's latest done or skipped occurrence. */
  static reopen(householdId: string, occurrenceId: string) {
    return ChoreService.resolve(householdId, occurrenceId, "reopen");
  }
}
