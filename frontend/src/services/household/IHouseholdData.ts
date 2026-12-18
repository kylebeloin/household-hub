import { z } from "zod";
import {
  householdMemberSchema,
  householdSchema,
  type IHousehold,
  type IHouseholdMember,
} from "../../models";

/** The household the signed-in user belongs to, with its members. */
export interface IHouseholdData extends IHousehold {
  members: IHouseholdMember[];
}

export const householdDataSchema = householdSchema.extend({
  members: z.array(householdMemberSchema),
}) satisfies z.ZodType<IHouseholdData>;
