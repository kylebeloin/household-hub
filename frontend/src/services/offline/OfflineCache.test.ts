import { describe, expect, it } from "@jest/globals";
import { z } from "zod";
import { NetworkError } from "../errors";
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
