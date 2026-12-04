import express, { type RequestHandler } from "express";
import { z } from "zod";
import { RequestContext, HttpBadRequest } from "../http";

const householdIdSchema = z.uuid().optional();
const parseJson = express.json({ limit: "16kb" });

/** Reads the JSON body, validates it with `schema` and exposes the result through `validatedBody`. */
export function validateBody(schema: z.ZodType): RequestHandler {
  return (request, response, next) => {
    parseJson(
      request,
      response,
      RequestContext.bind((error?: unknown) => {
        if (error) {
          next(error);
          return;
        }
        const parsed = schema.safeParse(request.body);
        if (!parsed.success) {
          next(new HttpBadRequest());
          return;
        }
        RequestContext.current.setValidatedBody(parsed.data);
        next();
      }),
    );
  };
}

/** Validates the optional X-Household-Id header and exposes it through `expectedHouseholdId`. */
export const validateHouseholdHeader: RequestHandler = (
  request,
  _response,
  next,
) => {
  const expected = householdIdSchema.safeParse(request.get("x-household-id"));
  if (!expected.success) {
    next(new HttpBadRequest());
    return;
  }
  RequestContext.current.expectedHouseholdId = expected.data;
  next();
};
