/**
 * @jest-environment node
 */
import { describe, expect, it, jest } from "@jest/globals";
import { ZodError } from "zod";
import { NetworkError, SessionExpiredError } from "../errors";
import { OfflineCache } from "../offline";
import { HouseholdService } from ".";
import { HouseholdContextChangedError } from "./errors";

const householdId = "00000000-0000-4000-8000-000000000001";

const household = {
  id: householdId,
  name: "Home",
  timezone: "America/New_York",
  ownerUserId: "00000000-0000-4000-8000-000000000002",
};

const member = {
  id: "00000000-0000-4000-8000-000000000002",
  email: "alex@household.test",
  displayName: "Alex",
  role: "admin",
  settings: {
    color: null,
    avatarUrl: null,
    timezone: null,
    hiddenCalendarIds: [],
  },
};

function respond(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
  });
}

function stubFetch(...responses: Response[]) {
  const spy = jest.spyOn(globalThis, "fetch");
  for (const response of responses) spy.mockResolvedValueOnce(response);
  return spy;
}

describe("HouseholdService.getHousehold", () => {
  it("loads the household and then its members", async () => {
    const fetchSpy = stubFetch(respond(200, household), respond(200, [member]));
    const { signal } = new AbortController();

    await expect(
      HouseholdService.getHousehold(householdId, signal),
    ).resolves.toEqual({
      ...household,
      members: [member],
    });

    const common: RequestInit = {
      signal,
      credentials: "same-origin",
      cache: "no-store",
    };
    expect(fetchSpy).toHaveBeenNthCalledWith(1, "/api/household", common);
    expect(fetchSpy).toHaveBeenNthCalledWith(2, "/api/household/members", {
      ...common,
      headers: { "X-Household-Id": householdId },
    });
  });

  it("returns null without loading members when the user has no household", async () => {
    const fetchSpy = stubFetch(respond(404));

    await expect(HouseholdService.getHousehold(null)).resolves.toBeNull();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("rejects when the household request fails", async () => {
    stubFetch(respond(500));

    await expect(HouseholdService.getHousehold(householdId)).rejects.toThrow(
      "Household request failed",
    );
  });

  it("rejects when the members request fails", async () => {
    stubFetch(respond(200, household), respond(403));

    await expect(HouseholdService.getHousehold(householdId)).rejects.toThrow(
      "Household members request failed",
    );
  });

  it.each([false, true])(
    "reports an expired session when loading household data (members: %s)",
    async (members) => {
      stubFetch(...(members ? [respond(200, household)] : []), respond(401));
      await expect(
        HouseholdService.getHousehold(householdId),
      ).rejects.toBeInstanceOf(SessionExpiredError);
    },
  );

  it("rejects a household that does not match the schema", async () => {
    const fetchSpy = stubFetch(respond(200, { ...household, name: 1 }));

    await expect(HouseholdService.getHousehold(householdId)).rejects.toThrow(
      ZodError,
    );
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("rejects members that do not match the schema", async () => {
    stubFetch(
      respond(200, household),
      respond(200, [{ ...member, role: "owner" }]),
    );

    await expect(HouseholdService.getHousehold(householdId)).rejects.toThrow(
      ZodError,
    );
  });

  it("does not restore household data for a different membership", async () => {
    OfflineCache.instance.setUser(member.id);
    const fetch = stubFetch(respond(200, household), respond(200, [member]));
    await HouseholdService.getHousehold(householdId);
    fetch.mockRejectedValue(new TypeError("disconnected"));

    await expect(HouseholdService.getHousehold(null)).rejects.toBeInstanceOf(
      NetworkError,
    );
    await expect(HouseholdService.getHousehold(householdId)).resolves.toEqual({
      ...household,
      members: [member],
    });
  });
});

describe("HouseholdService writes", () => {
  const input = { name: "Home", timezone: "America/New_York" };

  it("creates a household without a household header", async () => {
    const fetchSpy = stubFetch(respond(201, household));
    const clear = jest.spyOn(OfflineCache.instance, "clear");

    await expect(HouseholdService.create(input)).resolves.toBeUndefined();
    expect(clear).toHaveBeenCalledTimes(1);

    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/household",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(input),
        headers: { "Content-Type": "application/json" },
      }),
    );
  });

  it("updates the household scoped to its id", async () => {
    const fetchSpy = stubFetch(respond(200, household));
    const clear = jest.spyOn(OfflineCache.instance, "clear");

    await HouseholdService.update(householdId, input);
    expect(clear).not.toHaveBeenCalled();

    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/household",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify(input),
        headers: {
          "Content-Type": "application/json",
          "X-Household-Id": householdId,
        },
      }),
    );
  });

  it("adds a member", async () => {
    const memberInput = {
      email: "sam@household.test",
      displayName: "Sam",
      password: "secret",
    };
    const fetchSpy = stubFetch(respond(201, member));

    await HouseholdService.addMember(householdId, memberInput);

    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/household/members",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(memberInput),
      }),
    );
  });

  it("deletes the household", async () => {
    const fetchSpy = stubFetch(respond(204));
    const clear = jest.spyOn(OfflineCache.instance, "clear");

    await expect(HouseholdService.delete(householdId)).resolves.toBeUndefined();
    expect(clear).toHaveBeenCalledTimes(1);

    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/household",
      expect.objectContaining({
        method: "DELETE",
        headers: { "X-Household-Id": householdId },
      }),
    );
  });

  it("rejects a created household that does not match the schema", async () => {
    stubFetch(respond(201, { id: householdId }));

    await expect(HouseholdService.create(input)).rejects.toThrow(ZodError);
  });

  it("rejects an added member that does not match the schema", async () => {
    stubFetch(respond(201, { ...member, settings: null }));

    await expect(
      HouseholdService.addMember(householdId, {
        email: "sam@household.test",
        displayName: "Sam",
        password: "secret",
      }),
    ).rejects.toThrow(ZodError);
  });

  it("rejects an update answered with the wrong status", async () => {
    stubFetch(respond(201, household));

    await expect(HouseholdService.update(householdId, input)).rejects.toThrow(
      "PATCH /api/household failed",
    );
  });

  it("reports a changed household", async () => {
    stubFetch(respond(409, { code: "HOUSEHOLD_CONTEXT_CHANGED" }));
    const clear = jest.spyOn(OfflineCache.instance, "clear");

    await expect(HouseholdService.delete(householdId)).rejects.toBeInstanceOf(
      HouseholdContextChangedError,
    );
    expect(clear).not.toHaveBeenCalled();
  });
});
