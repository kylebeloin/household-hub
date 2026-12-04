import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { IHouseholdRepository } from "../repositories/household-repository";
import { emailSchema, hashPassword, passwordSchema } from "./auth-service";

const timezoneSchema = z.string().trim().min(1).max(255).refine((value) => {
  if (/^[+-]/.test(value)) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
});

export const householdInputSchema = z.object({
  name: z.string().trim().min(1).max(200),
  timezone: timezoneSchema,
}).strict();

export const householdUpdateSchema = householdInputSchema.partial().refine(
  (value) => value.name !== undefined || value.timezone !== undefined,
);

export const householdMemberInputSchema = z.object({
  email: emailSchema,
  displayName: z.string().trim().min(1).max(200),
  password: passwordSchema,
}).strict();

export class HouseholdService {
  constructor(private readonly repository: IHouseholdRepository) {}

  get(actorId: string) { return this.repository.get(actorId); }
  listMembers(actorId: string, expectedHouseholdId?: string) { return this.repository.listMembers(actorId, expectedHouseholdId); }
  create(actorId: string, input: z.infer<typeof householdInputSchema>) {
    return this.repository.create(actorId, randomUUID(), householdInputSchema.parse(input));
  }
  update(actorId: string, input: z.infer<typeof householdUpdateSchema>, expectedHouseholdId?: string) {
    return this.repository.update(actorId, householdUpdateSchema.parse(input), expectedHouseholdId);
  }
  delete(actorId: string, expectedHouseholdId?: string) { return this.repository.delete(actorId, expectedHouseholdId); }
  async addMember(actorId: string, input: z.infer<typeof householdMemberInputSchema>, expectedHouseholdId?: string) {
    const { password, ...data } = householdMemberInputSchema.parse(input);
    return this.repository.addMember(actorId, { ...data, id: randomUUID(), passwordHash: await hashPassword(password) }, expectedHouseholdId);
  }
}
