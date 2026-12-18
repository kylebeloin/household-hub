import { z } from "zod";
import { userSchema, type IUser } from "../../models";

export interface IUserSession {
  user: IUser;
  /** The server's session expiry in Unix seconds, if provided. */
  expiresAt: number | null;
}

export const userSessionSchema = z.object({
  user: userSchema,
  expiresAt: z.number().int().positive().nullable(),
}) satisfies z.ZodType<IUserSession>;
