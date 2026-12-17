import { beforeEach } from "@jest/globals";
import { OfflineCache } from "./src/services/offline/OfflineCache";

beforeEach(async () => {
  const cache = OfflineCache.instance;
  cache.setUser(null);
  await cache.clear();
});
