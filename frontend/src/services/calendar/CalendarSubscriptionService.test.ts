/**
 * @jest-environment node
 */
import { describe, expect, it, jest } from "@jest/globals";
import type { ICalendar, ICalendarSubscription } from "../../models";
import { CalendarSubscriptionService } from "./CalendarSubscriptionService";
import { FeedUnavailableError } from "./errors";

const subscription: ICalendarSubscription = {
  id: "7f0c3a52-3a0f-4b3e-8d0e-0a4b5c6d7e8f",
  calendarId: "1b2c3d4e-5f60-4718-9a0b-1c2d3e4f5a6b",
  createdBy: null,
  attendeeUserIds: ["3d4e5f60-7182-4930-9c1d-3e4f5a6b7c8d"],
  lastSyncedAt: "2026-12-10T09:00:00.000Z",
  lastError: null,
  createdAt: "2026-12-10T09:00:00.000Z",
};
const calendar: ICalendar = {
  id: subscription.calendarId,
  householdId: "2c3d4e5f-6071-4829-8b0c-2d3e4f5a6b7c",
  ownerUserId: null,
  name: "Work",
  color: "#aabbcc",
  source: "external",
  readOnly: true,
  createdAt: "2026-12-10T09:00:00.000Z",
  updatedAt: "2026-12-10T09:00:00.000Z",
};
const input = {
  name: "Work",
  color: "#aabbcc",
  url: "webcal://example.com/a.ics",
};

function respond(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
  });
}

describe("CalendarSubscriptionService", () => {
  it("lists, creates, syncs and sets the attendees of subscriptions for the household", async () => {
    const fetchSpy = jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(respond(200, [subscription]))
      .mockResolvedValueOnce(respond(201, { calendar, subscription }))
      .mockResolvedValueOnce(respond(200, subscription))
      .mockResolvedValueOnce(respond(200, subscription));

    await expect(CalendarSubscriptionService.list("h1")).resolves.toEqual([
      subscription,
    ]);
    await expect(
      CalendarSubscriptionService.create("h1", input),
    ).resolves.toEqual({ calendar, subscription });
    await expect(
      CalendarSubscriptionService.sync("h1", subscription.id),
    ).resolves.toEqual(subscription);
    await expect(
      CalendarSubscriptionService.setAttendees(
        "h1",
        subscription.id,
        subscription.attendeeUserIds,
      ),
    ).resolves.toEqual(subscription);

    expect(
      fetchSpy.mock.calls.map(([path, init]) => [path, init?.method]),
    ).toEqual([
      ["/api/calendar-subscriptions", undefined],
      ["/api/calendar-subscriptions", "POST"],
      [`/api/calendar-subscriptions/${subscription.id}/sync`, "POST"],
      [`/api/calendar-subscriptions/${subscription.id}`, "PATCH"],
    ]);
    expect(fetchSpy.mock.calls[1][1]?.body).toBe(JSON.stringify(input));
    expect(fetchSpy.mock.calls[3][1]?.body).toBe(
      JSON.stringify({ attendeeUserIds: subscription.attendeeUserIds }),
    );
  });

  it("throws FeedUnavailableError with the server's reason when the feed cannot be read", async () => {
    jest.spyOn(globalThis, "fetch").mockResolvedValue(
      respond(422, {
        error: "The calendar server answered with status 404.",
        code: "FEED_UNAVAILABLE",
      }),
    );

    const failure = CalendarSubscriptionService.create("h1", input);
    await expect(failure).rejects.toBeInstanceOf(FeedUnavailableError);
    await expect(failure).rejects.toThrow(
      "The calendar server answered with status 404.",
    );
  });

  it.each([
    [422, { error: "Something else", code: "OTHER" }],
    [500, {}],
  ])("rejects a %i response as a plain failure", async (status, body) => {
    jest.spyOn(globalThis, "fetch").mockResolvedValue(respond(status, body));

    const failure = CalendarSubscriptionService.create("h1", input);
    await expect(failure).rejects.toThrow(Error);
    await expect(failure).rejects.not.toBeInstanceOf(FeedUnavailableError);
  });
});
