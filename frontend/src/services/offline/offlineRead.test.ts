import { expect, it, jest } from "@jest/globals";
import { z } from "zod";
import { NetworkError } from "../errors";
import { MemoryOfflineStore } from "./MemoryOfflineStore";
import { OfflineCache } from "./OfflineCache";
import { offlineRead } from "./offlineRead";

it("preserves the service receiver and uses cached results only on network errors", async () => {
  const cache = new OfflineCache(new MemoryOfflineStore());
  const load = jest.fn<(id: string) => Promise<string>>();
  const networkError = new NetworkError("offline");
  const serverError = new Error("server error");
  load
    .mockResolvedValueOnce("loaded")
    .mockRejectedValueOnce(networkError)
    .mockRejectedValueOnce(networkError)
    .mockRejectedValueOnce(serverError);

  class Service {
    private readonly load = load;

    @offlineRead(
      {
        resource: "test",
        version: 1,
        schema: z.string(),
        key: (id: string) => id,
      },
      cache,
    )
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
});
