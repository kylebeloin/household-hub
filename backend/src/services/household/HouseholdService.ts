import { randomUUID } from "node:crypto";
import type { z } from "zod";
import {
  recordSecurityEvent,
  SecurityEvent,
  type LogFields,
} from "../../logging";
import type { IHouseholdRepository } from "../../repositories/household";
import { hashPassword } from "../auth";
import {
  householdInputSchema,
  householdMemberInputSchema,
  householdMemberUpdateSchema,
  householdUpdateSchema,
} from "./householdSchemas";

/** Records a security event once the change has succeeded. */
function audited<T extends readonly [unknown, unknown]>(
  result: T,
  event: SecurityEvent,
  fields: LogFields,
): T {
  if (result[1] === null) recordSecurityEvent(event, fields);
  return result;
}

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
    const id = randomUUID();
    return audited(
      await this.repository.addMember(
        actorId,
        { ...data, id, passwordHash: await hashPassword(password) },
        expectedHouseholdId,
      ),
      SecurityEvent.userCreated,
      { "app.target_user.id": id, "app.target_user.role": "member" },
    );
  }

  async updateMember(
    actorId: string,
    id: string,
    input: z.infer<typeof householdMemberUpdateSchema>,
    expectedHouseholdId?: string,
  ) {
    const data = householdMemberUpdateSchema.parse(input);
    const result = await this.repository.updateMember(
      actorId,
      id,
      data,
      expectedHouseholdId,
    );
    return data.role === undefined
      ? result
      : audited(result, SecurityEvent.authzChange, {
          "security.reason": "role_change",
          "app.target_user.id": id,
          "app.target_user.role": data.role,
        });
  }

  async resetMemberPassword(
    actorId: string,
    id: string,
    password: string,
    expectedHouseholdId?: string,
  ) {
    return audited(
      await this.repository.resetMemberPassword(
        actorId,
        id,
        await hashPassword(password),
        expectedHouseholdId,
      ),
      SecurityEvent.passwordChange,
      { "security.reason": "member_reset", "app.target_user.id": id },
    );
  }

  async removeMember(
    actorId: string,
    id: string,
    expectedHouseholdId?: string,
  ) {
    return audited(
      await this.repository.removeMember(actorId, id, expectedHouseholdId),
      SecurityEvent.authzChange,
      { "security.reason": "member_removed", "app.target_user.id": id },
    );
  }
}
