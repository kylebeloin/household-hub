import { describe, expect, it } from "@jest/globals";
import type { ICalendarSubscription } from "../../models";
import { describeSubscription } from "./subscriptionStatus";

const base: ICalendarSubscription = {
  id: "s1",
  calendarId: "c1",
  createdBy: null,
  attendeeUserIds: [],
  lastSyncedAt: null,
  lastError: null,
  createdAt: "2026-12-10T09:00:00.000Z",
};

describe("describeSubscription", () => {
  it("reports the last successful sync", () => {
    expect(
      describeSubscription({
        ...base,
        lastSyncedAt: "2026-12-10T09:00:00.000Z",
      }),
    ).toMatch(/^Synced \S/);
  });

  it("reports why the last sync failed, even after an earlier success", () => {
    expect(
      describeSubscription({
        ...base,
        lastSyncedAt: "2026-12-10T09:00:00.000Z",
        lastError: "The calendar server answered with status 404.",
      }),
    ).toBe("Last sync failed: The calendar server answered with status 404.");
  });

  it("covers a subscription that has not synced and a missing one", () => {
    expect(describeSubscription(base)).toBe("Not synced yet");
    expect(describeSubscription(null)).toBe("Subscribed calendar");
  });
});
