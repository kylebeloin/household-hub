import { describe, expect, it } from "@jest/globals";
import { z } from "zod";
import { NetworkError } from "../errors";
import { OfflineStatusService } from "../offline-status";
import { MemoryOfflineStore } from "./MemoryOfflineStore";
import { OfflineCache, type IOfflineReadPolicy } from "./OfflineCache";

const offline = new NetworkError("offline");
const policy: IOfflineReadPolicy<[string], string> = {
  resource: "test",
  version: 1,
  schema: z.string(),
  key: (value) => value,
};

function setup() {
  const store = new MemoryOfflineStore();
  const cache = new OfflineCache(store);
  cache.setUser("user-1");
  return { cache, store };
}

describe("OfflineCache", () => {
  it("uses a validated entry for the same user and key only", async () => {
    const { cache } = setup();
    await cache.read(policy, ["range"], async () => "loaded");
    const fail = async (): Promise<string> => {
      throw offline;
    };

    await expect(cache.read(policy, ["range"], fail)).resolves.toBe("loaded");
    await expect(cache.read(policy, ["other"], fail)).rejects.toBe(offline);
    cache.setUser("user-2");
    await expect(cache.read(policy, ["range"], fail)).rejects.toBe(offline);
    cache.setUser(null);
    await expect(cache.read(policy, ["range"], fail)).rejects.toBe(offline);
  });

  it("reports the saved timestamp when falling back after a network failure", async () => {
    const { cache } = setup();
    OfflineStatusService.markOnline();
    OfflineStatusService.clearSavedReadTime();
    await cache.read(policy, ["range"], async () => "loaded");
    const savedAt = OfflineStatusService.getSnapshot().lastUpdatedAt;
    const fail = async (): Promise<string> => {
      throw offline;
    };

    await expect(cache.read(policy, ["range"], fail)).resolves.toBe("loaded");
    expect(OfflineStatusService.getSnapshot()).toEqual({
      isOffline: true,
      lastUpdatedAt: savedAt,
    });
  });

  it("stays offline on cache hits and recovers only after a live response", async () => {
    const { cache } = setup();
    await cache.read(policy, ["range"], async () => "loaded");
    const fail = async (): Promise<string> => {
      throw offline;
    };
    OfflineStatusService.markOffline();

    await expect(cache.read(policy, ["range"], fail)).resolves.toBe("loaded");
    expect(OfflineStatusService.getSnapshot().isOffline).toBe(true);

    await cache.read(policy, ["range"], async () => "live");
    expect(OfflineStatusService.getSnapshot().isOffline).toBe(false);
  });

  it("clears the displayed saved timestamp when cached reads are cleared", async () => {
    const { cache } = setup();
    await cache.read(policy, ["range"], async () => "loaded");
    expect(OfflineStatusService.getSnapshot().lastUpdatedAt).not.toBeNull();

    await cache.clear();

    expect(OfflineStatusService.getSnapshot().lastUpdatedAt).toBeNull();
  });

  it("ignores outdated or invalid entries", async () => {
    const { cache, store } = setup();
    await cache.read(policy, ["range"], async () => "loaded");
    const fail = async (): Promise<string> => {
      throw offline;
    };

    await expect(
      cache.read({ ...policy, version: 2 }, ["range"], fail),
    ).rejects.toBe(offline);
    await store.set(JSON.stringify(["user-1", "test", "range"]), {
      version: 1,
      savedAt: new Date().toISOString(),
      value: 42,
    });
    await expect(cache.read(policy, ["range"], fail)).rejects.toBe(offline);
  });

  it("removes saved entries for every user when cleared", async () => {
    const { cache } = setup();
    await cache.read(policy, ["range"], async () => "first user");
    cache.setUser("user-2");
    await cache.read(policy, ["range"], async () => "second user");
    await cache.clear();

    for (const id of ["user-1", "user-2"]) {
      cache.setUser(id);
      await expect(
        cache.read(policy, ["range"], async () => {
          throw offline;
        }),
      ).rejects.toBe(offline);
    }
  });

  it("does not restore a read that began before the cache was cleared", async () => {
    const { cache } = setup();
    let finish!: (value: string) => void;
    const pending = cache.read(
      policy,
      ["range"],
      () =>
        new Promise<string>((resolve) => {
          finish = resolve;
        }),
    );
    await cache.clear();
    finish("late result");
    await expect(pending).resolves.toBe("late result");
    await expect(
      cache.read(policy, ["range"], async () => {
        throw offline;
      }),
    ).rejects.toBe(offline);
  });

  it("drops matching snapshots without re-saving a late result", async () => {
    const { cache } = setup();
    const householdPolicy: IOfflineReadPolicy<[string], string> = {
      ...policy,
      resource: "household:current",
      key: (householdId) => householdId,
    };
    const eventPolicy: IOfflineReadPolicy<[string], string> = {
      ...policy,
      resource: "calendar-events:list",
      key: (key) => key,
    };
    await cache.read(
      householdPolicy,
      ["household-1"],
      async () => "saved household",
    );
    await cache.read(
      eventPolicy,
      ["household-1/range"],
      async () => "saved events",
    );

    let finishLoads!: () => void;
    const finished = new Promise<void>((resolve) => {
      finishLoads = resolve;
    });
    const pendingHousehold = cache.read(householdPolicy, ["household-1"], () =>
      finished.then(() => "refreshed household"),
    );
    const pendingEvents = cache.read(eventPolicy, ["household-1/range"], () =>
      finished.then(() => "stale events"),
    );
    await cache.invalidate([
      {
        resource: "calendar-events:list",
        keyPrefix: "household-1/",
      },
    ]);
    finishLoads();
    await expect(pendingHousehold).resolves.toBe("refreshed household");
    await expect(pendingEvents).resolves.toBe("stale events");

    await expect(
      cache.read(householdPolicy, ["household-1"], async () => {
        throw offline;
      }),
    ).resolves.toBe("refreshed household");
    await expect(
      cache.read(eventPolicy, ["household-1/range"], async () => {
        throw offline;
      }),
    ).rejects.toBe(offline);
  });

  it("does not return a previous user's entry after the user changes mid-request", async () => {
    const { cache } = setup();
    await cache.read(policy, ["range"], async () => "private");
    let fail!: (error: NetworkError) => void;
    const pending = cache.read(
      policy,
      ["range"],
      () =>
        new Promise<string>((_, reject) => {
          fail = reject;
        }),
    );
    cache.setUser("user-2");
    fail(offline);
    await expect(pending).rejects.toBe(offline);
  });
});
