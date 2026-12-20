import { assertHouseholdUnchanged } from "./assertHouseholdUnchanged";
import { fetchWithNetworkError, SessionExpiredError } from "../errors";
import { HttpStatus } from "../../utils/http";
import { LogService, routeTemplate } from "../logging";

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
  const response = await fetchWithNetworkError(path, {
    ...init,
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(householdId ? { "X-Household-Id": householdId } : {}),
    },
    credentials: "same-origin",
    cache: "no-store",
  });
  if (response.status === HttpStatus.Unauthorized)
    throw new SessionExpiredError("Session expired");
  const accepted: readonly number[] = Array.isArray(status) ? status : [status];
  if (!accepted.includes(response.status)) {
    if (householdId && response.status === HttpStatus.Conflict)
      LogService.instance.warn("household.context_conflict", {
        "http.route": routeTemplate(
          new URL(
            path,
            typeof location === "undefined"
              ? "http://localhost"
              : location.origin,
          ).pathname,
        ),
        "http.response.status_code": response.status,
      });
    if (householdId) await assertHouseholdUnchanged(response);
    throw new Error(`${init.method ?? "GET"} ${path} failed`);
  }
  return response;
}
