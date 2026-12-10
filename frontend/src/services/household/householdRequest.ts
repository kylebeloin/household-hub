import { assertHouseholdUnchanged } from "./assertHouseholdUnchanged";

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
  const response = await fetch(path, {
    ...init,
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(householdId ? { "X-Household-Id": householdId } : {}),
    },
    credentials: "same-origin",
    cache: "no-store",
  });
  const accepted: readonly number[] = Array.isArray(status) ? status : [status];
  if (!accepted.includes(response.status)) {
    if (householdId) await assertHouseholdUnchanged(response);
    throw new Error(`${init.method ?? "GET"} ${path} failed`);
  }
  return response;
}
