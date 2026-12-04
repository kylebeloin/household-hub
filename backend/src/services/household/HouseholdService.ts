import { randomUUID } from "node:crypto";
import type { z } from "zod";
import type { IHouseholdRepository } from "../../repositories/household";
import { hashPassword } from "../auth";
import {
  householdInputSchema,
  householdMemberInputSchema,
  householdUpdateSchema,
} from "./householdSchemas";

export class HouseholdService {
  constructor(private readonly repository: IHouseholdRepository) {}

  get(actorId: string) {
    return this.repository.get(actorId);
  }
  listMembers(actorId: string, expectedHouseholdId?: string) {
    return this.repository.listMembers(actorId, expectedHouseholdId);
  }
  create(actorId: string, input: z.infer<typeof householdInputSchema>) {
    return this.repository.create(
      actorId,
      randomUUID(),
      householdInputSchema.parse(input),
    );
  }
  update(
    actorId: string,
    input: z.infer<typeof householdUpdateSchema>,
    expectedHouseholdId?: string,
  ) {
    return this.repository.update(
      actorId,
      householdUpdateSchema.parse(input),
      expectedHouseholdId,
    );
  }
  delete(actorId: string, expectedHouseholdId?: string) {
    return this.repository.delete(actorId, expectedHouseholdId);
  }
  async addMember(
    actorId: string,
    input: z.infer<typeof householdMemberInputSchema>,
    expectedHouseholdId?: string,
  ) {
    const { password, ...data } = householdMemberInputSchema.parse(input);
    return this.repository.addMember(
      actorId,
      { ...data, id: randomUUID(), passwordHash: await hashPassword(password) },
      expectedHouseholdId,
    );
  }
}
