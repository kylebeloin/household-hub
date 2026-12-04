import type { RequestHandler } from "express";
import { z } from "zod";

const householdIdSchema = z.uuid().optional();

/** Parses the JSON body with `schema` and stores the result in `response.locals.body`. */
export function validateBody(schema: z.ZodType): RequestHandler {
  return (request, response, next) => {
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: "Invalid request" });
      return;
    }
    response.locals.body = parsed.data;
    next();
  };
}

/** Validates the optional X-Household-Id header and stores it in `response.locals.expectedHouseholdId`. */
export const validateHouseholdHeader: RequestHandler = (request, response, next) => {
  const expected = householdIdSchema.safeParse(request.get("x-household-id"));
  if (!expected.success) {
    response.status(400).json({ error: "Invalid request" });
    return;
  }
  response.locals.expectedHouseholdId = expected.data;
  next();
};
