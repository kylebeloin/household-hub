import express, { type RequestHandler } from "express";
import { z } from "zod";
import { RequestContext, HttpBadRequest } from "../http";
import { StaleUserError } from "./StaleUserError";

const householdIdSchema = z.uuid().optional();
const userIdSchema = z.uuid().optional();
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

/** Validates the route parameters with `schema` and exposes the result through `validatedParams`. */
export function validateParams(schema: z.ZodType): RequestHandler {
  return (request, _response, next) => {
    const parsed = schema.safeParse(request.params);
    if (!parsed.success) {
      next(new HttpBadRequest());
      return;
    }
    RequestContext.current.setValidatedParams(parsed.data);
    next();
  };
}

/** Validates the query string with `schema` and exposes the result through `validatedQuery`. */
export function validateQuery(schema: z.ZodType): RequestHandler {
  return (request, _response, next) => {
    const parsed = schema.safeParse(request.query);
    if (!parsed.success) {
      next(new HttpBadRequest());
      return;
    }
    RequestContext.current.setValidatedQuery(parsed.data);
    next();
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

/** Validates the optional X-Expected-User-Id header and answers 409 when it is not the signed-in user. */
export const validateUserHeader: RequestHandler = (
  request,
  _response,
  next,
) => {
  const expected = userIdSchema.safeParse(request.get("x-expected-user-id"));
  if (!expected.success) {
    next(new HttpBadRequest());
    return;
  }
  if (
    expected.data !== undefined &&
    expected.data.toLowerCase() !== RequestContext.current.user.id.toLowerCase()
  ) {
    next(new StaleUserError());
    return;
  }
  next();
};
