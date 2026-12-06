import { randomUUID } from "node:crypto";
import type { z } from "zod";
import type { ITodoRepository } from "../../repositories/todo";
import {
  todoInputSchema,
  todoQuerySchema,
  todoUpdateSchema,
} from "./todoSchemas";

export class TodoService {
  constructor(private readonly repository: ITodoRepository) {}

  list(
    actorId: string,
    filters: z.input<typeof todoQuerySchema> = {},
    expectedHouseholdId?: string,
  ) {
    return this.repository.list(
      actorId,
      todoQuerySchema.parse(filters),
      expectedHouseholdId,
    );
  }

  create(
    actorId: string,
    input: z.input<typeof todoInputSchema>,
    expectedHouseholdId?: string,
  ) {
    return this.repository.create(
      actorId,
      randomUUID(),
      todoInputSchema.parse(input),
      expectedHouseholdId,
    );
  }

  update(
    actorId: string,
    id: string,
    input: z.input<typeof todoUpdateSchema>,
    expectedHouseholdId?: string,
  ) {
    return this.repository.update(
      actorId,
      id,
      todoUpdateSchema.parse(input),
      expectedHouseholdId,
    );
  }

  delete(actorId: string, id: string, expectedHouseholdId?: string) {
    return this.repository.delete(actorId, id, expectedHouseholdId);
  }
}
