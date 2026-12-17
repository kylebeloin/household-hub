import { assertHouseholdUnchanged } from "./assertHouseholdUnchanged";
import { NetworkError, SessionExpiredError } from "../errors";
import { HttpStatus } from "../../utils/http";

/**
 * Sends a same-origin JSON request, scoped to `householdId` when given, and
 * throws unless the response has `status` (or one of them).
 */
export async function householdRequest(
  path: string,
  status: number | readonly number[],
  householdId?: string,
  init: RequestInit = {},
): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: {
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(householdId ? { "X-Household-Id": householdId } : {}),
      },
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof TypeError && !init.signal?.aborted)
      throw new NetworkError(`Could not connect to ${path}`, { cause: error });
    throw error;
  }
  if (response.status === HttpStatus.Unauthorized)
    throw new SessionExpiredError("Session expired");
  const accepted: readonly number[] = Array.isArray(status) ? status : [status];
  if (!accepted.includes(response.status)) {
    if (householdId) await assertHouseholdUnchanged(response);
    throw new Error(`${init.method ?? "GET"} ${path} failed`);
  }
  return response;
}
