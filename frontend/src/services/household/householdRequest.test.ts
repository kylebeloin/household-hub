/**
 * @jest-environment node
 */
import { describe, expect, it, jest } from "@jest/globals";
import {
  NetworkError,
  SessionExpiredError,
  StaleContextError,
} from "../errors";
import { HouseholdContextChangedError } from "./errors";
import { householdRequest } from "./householdRequest";

const householdId = "00000000-0000-4000-8000-000000000001";

function respond(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
  });
}

function stubFetch(response: Response) {
  return jest.spyOn(globalThis, "fetch").mockResolvedValue(response);
}

describe("householdRequest", () => {
  it("returns the response when it has the expected status", async () => {
    const response = respond(200, { ok: true });
    stubFetch(response);

    await expect(
      householdRequest("/api/things", 200, householdId),
    ).resolves.toBe(response);
  });

  it("scopes the request to the household and sends JSON bodies", async () => {
    const fetchSpy = stubFetch(respond(201, {}));

    await householdRequest("/api/things", 201, householdId, {
      method: "POST",
      body: '{"a":1}',
    });

    expect(fetchSpy).toHaveBeenCalledWith("/api/things", {
      method: "POST",
      body: '{"a":1}',
      headers: {
        "Content-Type": "application/json",
        "X-Household-Id": householdId,
      },
      credentials: "same-origin",
      cache: "no-store",
    });
  });

  it("omits the content type without a body and the household header without a household", async () => {
    const fetchSpy = stubFetch(respond(200, {}));

    await householdRequest("/api/household", 200);

    expect(fetchSpy.mock.calls[0]?.[1]?.headers).toEqual({});
  });

  it("passes the abort signal through", async () => {
    const fetchSpy = stubFetch(respond(200, {}));
    const { signal } = new AbortController();

    await householdRequest("/api/things", 200, householdId, { signal });

    expect(fetchSpy.mock.calls[0]?.[1]?.signal).toBe(signal);
  });

  it("distinguishes a connection failure from an aborted request", async () => {
    jest.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("offline"));

    await expect(
      householdRequest("/api/things", 200, householdId),
    ).rejects.toBeInstanceOf(NetworkError);

    const controller = new AbortController();
    controller.abort();
    await expect(
      householdRequest("/api/things", 200, householdId, {
        signal: controller.signal,
      }),
    ).rejects.toThrow(TypeError);
  });

  it("names the method and path when the status is unexpected", async () => {
    stubFetch(respond(500));

    await expect(
      householdRequest("/api/things/1", 204, householdId, { method: "DELETE" }),
    ).rejects.toThrow("DELETE /api/things/1 failed");
  });

  it("defaults the method to GET in the failure message", async () => {
    stubFetch(respond(404));

    await expect(
      householdRequest("/api/things", 200, householdId),
    ).rejects.toThrow("GET /api/things failed");
  });

  it("rejects a success status other than the expected one", async () => {
    stubFetch(respond(200, {}));

    await expect(
      householdRequest("/api/things", 201, householdId, { method: "POST" }),
    ).rejects.toThrow("POST /api/things failed");
  });

  it("throws HouseholdContextChangedError when the household changed", async () => {
    stubFetch(respond(409, { code: "HOUSEHOLD_CONTEXT_CHANGED" }));

    const request = householdRequest("/api/things", 200, householdId);

    await expect(request).rejects.toBeInstanceOf(HouseholdContextChangedError);
    await expect(request).rejects.toBeInstanceOf(StaleContextError);
  });

  it("throws SessionExpiredError when the session is unauthorized", async () => {
    stubFetch(respond(401));

    const request = householdRequest("/api/things", 200, householdId);

    await expect(request).rejects.toBeInstanceOf(SessionExpiredError);
    await expect(request).rejects.toBeInstanceOf(StaleContextError);
  });

  it("treats other conflicts as ordinary failures", async () => {
    stubFetch(respond(409, { code: "SOMETHING_ELSE" }));

    await expect(
      householdRequest("/api/things", 200, householdId),
    ).rejects.toThrow("GET /api/things failed");
  });

  it("ignores the household conflict code when no household was sent", async () => {
    const response = respond(409, { code: "HOUSEHOLD_CONTEXT_CHANGED" });
    stubFetch(response);

    await expect(householdRequest("/api/household", 201)).rejects.toThrow(
      "GET /api/household failed",
    );
    expect(response.bodyUsed).toBe(false);
  });
});
