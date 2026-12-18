import { expect, it, jest } from "@jest/globals";
import { z } from "zod";
import { validate } from "../../utils/validation";
import { NetworkError } from "../errors";
import { MemoryOfflineStore } from "./MemoryOfflineStore";
import { OfflineCache } from "./OfflineCache";
import { cache, cached } from "./cached";

it("preserves the service receiver and uses cached results only on network errors", async () => {
  const offlineCache = new OfflineCache(new MemoryOfflineStore());
  offlineCache.setUser("user-1");
  const load = jest.fn<(id: string) => Promise<string>>();
  const checkInput = jest.fn(() => true);
  const networkError = new NetworkError("offline");
  const serverError = new Error("server error");
  load
    .mockResolvedValueOnce("loaded")
    .mockRejectedValueOnce(networkError)
    .mockRejectedValueOnce(networkError)
    .mockRejectedValueOnce(serverError);

  @cache("test-service")
  class Service {
    private readonly load = load;

    @cached(
      {
        key: (id: string) => id,
      },
      offlineCache,
    )
    @validate([z.tuple([z.string().refine(checkInput)]), z.string()])
    async read(id: string): Promise<string> {
      return this.load(id);
    }
  }

  const service = new Service();
  await expect(service.read("first")).resolves.toBe("loaded");
  await expect(service.read("first")).resolves.toBe("loaded");
  await expect(service.read("other")).rejects.toBe(networkError);
  await expect(service.read("first")).rejects.toBe(serverError);
  expect(load.mock.calls).toEqual([["first"], ["first"], ["other"], ["first"]]);
  expect(checkInput.mock.calls).toHaveLength(4);
});

it("derives cache resources from the service namespace and method name", async () => {
  const offlineCache = new OfflineCache(new MemoryOfflineStore());
  offlineCache.setUser("user-1");

  @cache("first")
  class FirstService {
    @cached({ key: (id: string) => id }, offlineCache)
    @validate([undefined, z.string()])
    async read(id: string): Promise<string> {
      return id;
    }
  }

  @cache("second")
  class SecondService {
    @cached({ key: (id: string) => id }, offlineCache)
    @validate([undefined, z.string()])
    async read(id: string): Promise<string> {
      throw new NetworkError(`offline ${id}`);
    }
  }

  await expect(new FirstService().read("same-key")).resolves.toBe("same-key");
  await expect(new SecondService().read("same-key")).rejects.toBeInstanceOf(
    NetworkError,
  );
});

it("reuses the output schema to reject a persisted value from an older shape", async () => {
  const store = new MemoryOfflineStore();
  const offlineCache = new OfflineCache(store);
  offlineCache.setUser("user-1");
  const networkError = new NetworkError("offline");

  @cache("test-service")
  class Service {
    @cached({ key: () => "key" }, offlineCache)
    @validate([undefined, z.literal("valid")])
    async read(): Promise<"valid"> {
      throw networkError;
    }
  }

  const key = JSON.stringify(["user-1", "test-service:read", "key"]);
  const entry = { version: 1, savedAt: new Date().toISOString() };
  const service = new Service();
  await store.set(key, { ...entry, value: "invalid" });
  await expect(service.read()).rejects.toBe(networkError);
  await store.set(key, { ...entry, value: "valid" });
  await expect(service.read()).resolves.toBe("valid");
});

it("fails when the inner decorator has no output schema", () => {
  expect(() => {
    class Service {
      @cached({ key: () => "key" })
      @validate([])
      async read(): Promise<string> {
        return "value";
      }
    }
    return Service;
  }).toThrow(/requires @validate with an output schema/);
});
