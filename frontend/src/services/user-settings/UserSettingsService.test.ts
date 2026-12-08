/**
 * @jest-environment node
 */
import { describe, expect, it, jest } from "@jest/globals";
import { ZodError } from "zod";
import { StaleContextError } from "../errors";
import { UserSettingsSessionChangedError } from "./errors";
import { UserSettingsService } from "./UserSettingsService";

const userId = "00000000-0000-4000-8000-000000000002";

const settings = {
  color: "#00ff00",
  avatarUrl: null,
  timezone: "Asia/Tokyo",
  hiddenCalendarIds: ["00000000-0000-4000-8000-000000000009"],
};

function respond(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
  });
}

function stubFetch(response: Response) {
  return jest.spyOn(globalThis, "fetch").mockResolvedValue(response);
}

describe("UserSettingsService.update", () => {
  const input = { color: "#00ff00", timezone: "Asia/Tokyo" };

  it("patches the settings for the expected user", async () => {
    const fetchSpy = stubFetch(respond(200, settings));
    const { signal } = new AbortController();

    await expect(
      UserSettingsService.update(userId, input, signal),
    ).resolves.toEqual(settings);
    expect(fetchSpy).toHaveBeenCalledWith("/api/me/settings", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "X-Expected-User-Id": userId,
      },
      body: JSON.stringify(input),
      signal,
      credentials: "same-origin",
      cache: "no-store",
    });
  });

  it("reports a changed session when signed out", async () => {
    stubFetch(respond(401));

    const update = UserSettingsService.update(userId, input);

    await expect(update).rejects.toBeInstanceOf(
      UserSettingsSessionChangedError,
    );
    await expect(update).rejects.toBeInstanceOf(StaleContextError);
  });

  it("reports a changed session when another user is signed in", async () => {
    stubFetch(respond(409, { code: "USER_CONTEXT_CHANGED" }));

    await expect(
      UserSettingsService.update(userId, input),
    ).rejects.toBeInstanceOf(UserSettingsSessionChangedError);
  });

  it.each([
    ["another code", JSON.stringify({ code: "HOUSEHOLD_CONTEXT_CHANGED" })],
    ["a body that is not JSON", "conflict"],
  ])(
    "treats a conflict with %s as an ordinary failure",
    async (_label, body) => {
      stubFetch(new Response(body, { status: 409 }));

      await expect(UserSettingsService.update(userId, input)).rejects.toThrow(
        "User settings request failed",
      );
    },
  );

  it("rejects other statuses", async () => {
    stubFetch(respond(400, { error: "bad" }));

    await expect(UserSettingsService.update(userId, input)).rejects.toThrow(
      "User settings request failed",
    );
  });

  it("rejects settings that do not match the schema", async () => {
    stubFetch(respond(200, { ...settings, hiddenCalendarIds: ["nope"] }));

    await expect(UserSettingsService.update(userId, input)).rejects.toThrow(
      ZodError,
    );
  });
});
