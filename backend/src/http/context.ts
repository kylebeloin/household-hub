import type { Response } from "express";
import type { IUser } from "../models/user";
import { HttpErrors } from "./HttpError";

/** Typed access to the per-request values that middleware stores in `response.locals`. */

export function setCurrentUser(response: Response, user: IUser): void {
  response.locals.user = user;
}

/** Throws 401 when `requireAuth` has not run. */
export function currentUser(response: Response): IUser {
  const user = response.locals.user as IUser | undefined;
  if (!user) throw HttpErrors.unauthorized();
  return user;
}

export function setValidatedBody(response: Response, body: unknown): void {
  response.locals.body = body;
}

export function validatedBody<T>(response: Response): T {
  return response.locals.body as T;
}

export function setExpectedHouseholdId(
  response: Response,
  id: string | undefined,
): void {
  response.locals.expectedHouseholdId = id;
}

export function expectedHouseholdId(response: Response): string | undefined {
  return response.locals.expectedHouseholdId as string | undefined;
}
