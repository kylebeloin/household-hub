import type { RequestHandler } from "express";
import { z } from "zod";
import { HttpBadRequest, HttpConflict, RequestContext } from "../../http";

const expectedUserSchema = z.uuid().optional();

export const validateExpectedUser: RequestHandler = (
  request,
  _response,
  next,
) => {
  const expected = expectedUserSchema.safeParse(
    request.get("x-expected-user-id"),
  );
  if (!expected.success) {
    next(new HttpBadRequest());
    return;
  }
  if (
    expected.data !== undefined &&
    expected.data.toLowerCase() !== RequestContext.current.user.id.toLowerCase()
  ) {
    next(new HttpConflict("User changed", "USER_CONTEXT_CHANGED"));
    return;
  }
  next();
};
