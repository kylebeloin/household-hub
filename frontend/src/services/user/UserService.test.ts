/**
 * @jest-environment node
 */
import { describe, expect, it, jest } from "@jest/globals";
import { z, ZodError } from "zod";
import { NetworkError, SessionExpiredError } from "../errors";
import { OfflineCache } from "../offline";
import { LogService } from "../logging";
import { UserService } from "./UserService";

const user = {
  id: "00000000-0000-4000-8000-000000000002",
  householdId: "00000000-0000-4000-8000-000000000001",
  email: "alex@household.test",
  displayName: "Alex",
  role: "member",
  createdAt: "2026-01-05T10:00:00.000Z",
  settings: {
    color: "#ff0000",
    avatarUrl: null,
    timezone: "Europe/London",
    hiddenCalendarIds: [],
  },
};

function respond(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
  });
}

function respondWithSession(expiresAt = Math.floor(Date.now() / 1000) + 60) {
  return new Response(JSON.stringify(user), {
    headers: { "X-Session-Expires-At": String(expiresAt) },
  });
}

function stubFetch(response: Response) {
  return jest.spyOn(globalThis, "fetch").mockResolvedValue(response);
}

const cachePolicy = {
  resource: "session-test",
  version: 1,
  schema: z.string(),
  key: () => "key",
};
const offline = new NetworkError("offline");

function readOffline() {
  return OfflineCache.instance.read(cachePolicy, [], async () => {
    throw offline;
  });
}

function basicCredentials(init: RequestInit | undefined): string {
  const headers = init?.headers as Record<string, string>;
  const [scheme, encoded] = headers.Authorization.split(" ");
  expect(scheme).toBe("Basic");
  const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

describe("UserService.getCurrentUser", () => {
  it("returns the signed-in user", async () => {
    const fetchSpy = stubFetch(respond(200, user));
    const { signal } = new AbortController();
    const cache = OfflineCache.instance;
    cache.setUser(user.id);
    await cache.read(cachePolicy, [], async () => "saved");
    cache.setUser(null);

    await expect(UserService.getCurrentUser(signal)).resolves.toEqual(user);
    await expect(readOffline()).resolves.toBe("saved");
    expect(fetchSpy).toHaveBeenCalledWith("/api/auth/me", {
      signal,
      cache: "no-store",
      credentials: "same-origin",
    });
  });

  it("returns null when nobody is signed in", async () => {
    const fetch = stubFetch(respondWithSession());
    await UserService.getCurrentUser();
    const cache = OfflineCache.instance;
    await cache.read(cachePolicy, [], async () => "saved");

    fetch.mockResolvedValue(respond(401));
    await expect(UserService.getCurrentUser()).resolves.toBeNull();
    await expect(readOffline()).rejects.toBe(offline);
    fetch.mockRejectedValue(new TypeError("disconnected"));
    await expect(UserService.getCurrentUser()).rejects.toBeInstanceOf(
      NetworkError,
    );
  });

  it("restores a saved identity and its reads only on a network failure", async () => {
    const fetch = stubFetch(respondWithSession());
    await UserService.getCurrentUser();
    const cache = OfflineCache.instance;
    await cache.read(cachePolicy, [], async () => "saved");
    cache.setUser(null);

    fetch.mockRejectedValue(new TypeError("disconnected"));
    await expect(UserService.getCurrentUser()).resolves.toEqual(user);
    await expect(readOffline()).resolves.toBe("saved");

    fetch.mockResolvedValue(respond(500));
    await expect(UserService.getCurrentUser()).rejects.toThrow(
      "Session request failed",
    );
  });

  it("does not restore an expired saved identity", async () => {
    const now = Math.floor(Date.now() / 1000);
    const fetch = stubFetch(respondWithSession(now + 60));
    await UserService.getCurrentUser();
    jest.spyOn(Date, "now").mockReturnValue((now + 60) * 1000);
    fetch.mockRejectedValue(new TypeError("disconnected"));

    await expect(UserService.getCurrentUser()).rejects.toBeInstanceOf(
      NetworkError,
    );
  });

  it("rejects other failures", async () => {
    stubFetch(respond(500));

    await expect(UserService.getCurrentUser()).rejects.toThrow(
      "Session request failed",
    );
  });

  it("rejects a user that does not match the schema", async () => {
    stubFetch(respond(200, { ...user, role: "owner" }));

    await expect(UserService.getCurrentUser()).rejects.toThrow(ZodError);
  });
});

describe("UserService.login", () => {
  it("posts basic credentials and returns the user", async () => {
    const fetchSpy = stubFetch(respond(200, user));
    const { signal } = new AbortController();
    const cache = OfflineCache.instance;
    cache.setUser(user.id);
    await cache.read(cachePolicy, [], async () => "saved");
    cache.setUser(null);

    await expect(
      UserService.login("alex@household.test", "pass:word", signal),
    ).resolves.toEqual(user);
    await expect(readOffline()).resolves.toBe("saved");

    const [url, init] = fetchSpy.mock.calls[0] ?? [];
    expect(url).toBe("/api/auth/login");
    expect(init).toMatchObject({
      method: "POST",
      signal,
      cache: "no-store",
      credentials: "same-origin",
    });
    expect(basicCredentials(init)).toBe("alex@household.test:pass:word");
  });

  it("encodes non-Latin-1 credentials as UTF-8", async () => {
    const fetchSpy = stubFetch(respond(200, user));

    await UserService.login("zoë@household.test", "пароль✓");

    expect(basicCredentials(fetchSpy.mock.calls[0]?.[1])).toBe(
      "zoë@household.test:пароль✓",
    );
  });

  it("returns null for wrong credentials", async () => {
    stubFetch(respond(401));
    const cache = OfflineCache.instance;
    cache.setUser(user.id);
    await cache.read(cachePolicy, [], async () => "saved");

    await expect(UserService.login("a@b.test", "nope")).resolves.toBeNull();
    await expect(readOffline()).resolves.toBe("saved");
  });

  it("does not restore an older lookup's scope after a successful login", async () => {
    const cache = OfflineCache.instance;
    cache.setUser(user.id);
    await cache.read(cachePolicy, [], async () => "saved");
    cache.setUser(null);

    let resolveLookup!: (response: Response) => void;
    const lookup = new Promise<Response>((resolve) => {
      resolveLookup = resolve;
    });
    jest
      .spyOn(globalThis, "fetch")
      .mockReturnValueOnce(lookup)
      .mockResolvedValueOnce(respond(200, user));

    const pending = UserService.getCurrentUser();
    await UserService.login("alex@household.test", "password");
    resolveLookup(respond(200, { ...user, id: "another-user" }));
    await pending;

    await expect(readOffline()).resolves.toBe("saved");
  });

  it("rejects other failures", async () => {
    stubFetch(respond(503));

    await expect(UserService.login("a@b.test", "pw")).rejects.toThrow(
      "Login request failed",
    );
  });

  it("rejects a user that does not match the schema", async () => {
    stubFetch(respond(200, { id: user.id }));

    await expect(UserService.login("a@b.test", "pw")).rejects.toThrow(ZodError);
  });
});

describe("UserService.logout", () => {
  it("posts to the logout endpoint", async () => {
    const fetchSpy = stubFetch(respond(204));
    const { signal } = new AbortController();

    await expect(UserService.logout(signal)).resolves.toBeUndefined();
    expect(fetchSpy).toHaveBeenCalledWith("/api/auth/logout", {
      method: "POST",
      signal,
      cache: "no-store",
      credentials: "same-origin",
    });
  });

  it("accepts any successful status", async () => {
    stubFetch(respond(200, {}));

    await expect(UserService.logout()).resolves.toBeUndefined();
  });

  it("rejects a failed logout", async () => {
    stubFetch(respond(500));
    const clear = jest.spyOn(OfflineCache.instance, "clear");

    await expect(UserService.logout()).rejects.toThrow("Logout request failed");
    expect(clear).not.toHaveBeenCalled();
  });

  it("does not restore the old cache scope when a session lookup finishes after logout", async () => {
    let resolveLookup!: (response: Response) => void;
    const lookup = new Promise<Response>((resolve) => {
      resolveLookup = resolve;
    });
    jest
      .spyOn(globalThis, "fetch")
      .mockReturnValueOnce(lookup)
      .mockResolvedValueOnce(respond(204));

    const pending = UserService.getCurrentUser();
    await UserService.logout();
    resolveLookup(respondWithSession());
    await pending;

    const cache = OfflineCache.instance;
    await cache.read(cachePolicy, [], async () => "must not be saved");
    cache.setUser(user.id);
    await expect(readOffline()).rejects.toBe(offline);
    jest
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new TypeError("disconnected"));
    await expect(UserService.getCurrentUser()).rejects.toBeInstanceOf(
      NetworkError,
    );
  });

  it("reports failed cache cleanup without rejecting a successful sign-out", async () => {
    stubFetch(respond(204));
    const error = new Error("storage unavailable");
    jest.spyOn(OfflineCache.instance, "clear").mockRejectedValue(error);
    const warn = jest.spyOn(LogService.instance, "warn");

    await expect(UserService.logout()).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(
      "offline.session_cleanup_failed",
      expect.objectContaining({ "error.message": error.message }),
    );
  });
});

describe("account security", () => {
  it.each([
    ["logout", () => UserService.logout()],
    ["logout all", () => UserService.logoutAll(user.id)],
    [
      "password change",
      () => UserService.changePassword(user.id, "old password", "new password"),
    ],
  ])(
    "removes the cache scope and saved reads after %s",
    async (_, endSession) => {
      stubFetch(respond(204));
      const clear = jest.spyOn(OfflineCache.instance, "clear");
      const setUser = jest.spyOn(OfflineCache.instance, "setUser");

      await endSession();

      expect(setUser).toHaveBeenCalledWith(null);
      expect(clear).toHaveBeenCalledTimes(1);
    },
  );

  it("sends a password change with the expected user and handles incorrect credentials", async () => {
    const fetchSpy = stubFetch(
      respond(401, { code: "INCORRECT_CURRENT_PASSWORD" }),
    );
    const clear = jest.spyOn(OfflineCache.instance, "clear");
    await expect(
      UserService.changePassword(user.id, "old password", "new password"),
    ).resolves.toBe(false);
    expect(clear).not.toHaveBeenCalled();
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/auth/password",
      expect.objectContaining({
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Expected-User-Id": user.id,
        },
        body: JSON.stringify({
          currentPassword: "old password",
          newPassword: "new password",
        }),
      }),
    );
  });

  it("rejects stale sessions and unexpected responses when revoking", async () => {
    stubFetch(respond(409));
    await expect(UserService.logoutAll(user.id)).rejects.toThrow(
      "Session changed",
    );
    stubFetch(respond(500));
    await expect(UserService.logoutAll(user.id)).rejects.toThrow(
      "Session revocation failed",
    );
    stubFetch(respond(204));
    await expect(UserService.logoutAll(user.id)).resolves.toBeUndefined();
  });

  it.each([undefined, { error: "Unauthorized" }, { code: 123 }])(
    "treats a password 401 without the incorrect-password code as an expired session: %j",
    async (body) => {
      stubFetch(respond(401, body));
      await expect(
        UserService.changePassword(user.id, "old password", "new password"),
      ).rejects.toBeInstanceOf(SessionExpiredError);
    },
  );
});
