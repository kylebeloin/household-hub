import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createApp } from "../src/app";
import {
  FeedError,
  FeedErrorKind,
  feedUrl,
  fetchFeed,
  isBlockedAddress,
  parseIcs,
  type ICalendarFeedReader,
  type IImportedEvent,
} from "../src/calendar";
import { Tokens } from "../src/container";
import { SecretBox } from "../src/crypto";
import { migrate } from "../src/db/migrate";
import type { MockLogger } from "../src/logging/Logger.mock";
import type { ICalendarSubscription } from "../src/models/calendar";
import { PostgresHouseholdRepository } from "../src/repositories/household";
import { PostgresUserRepository } from "../src/repositories/user";
import { AuthService } from "../src/services/auth";
import {
  calendarSubscriptionInputSchema,
  CalendarSubscriptionService,
} from "../src/services/calendar";
import { HouseholdService } from "../src/services/household";
import { createTestContainer, testConfig } from "./testContainer";
import { connectionString, withTestSchema } from "./testDatabase";
import { withServer } from "./testServer";

const password = "correct horse battery";

// The shape Outlook publishes: Windows zone names defined inline, "Busy" for free/busy-only calendars.
const outlookFeed = [
  "BEGIN:VCALENDAR",
  "METHOD:PUBLISH",
  "PRODID:Microsoft Exchange Server 2010",
  "VERSION:2.0",
  "BEGIN:VTIMEZONE",
  "TZID:Pacific Standard Time",
  "BEGIN:STANDARD",
  "DTSTART:16010101T020000",
  "TZOFFSETFROM:-0700",
  "TZOFFSETTO:-0800",
  "RRULE:FREQ=YEARLY;INTERVAL=1;BYDAY=1SU;BYMONTH=11",
  "END:STANDARD",
  "BEGIN:DAYLIGHT",
  "DTSTART:16010101T020000",
  "TZOFFSETFROM:-0800",
  "TZOFFSETTO:-0700",
  "RRULE:FREQ=YEARLY;INTERVAL=1;BYDAY=2SU;BYMONTH=3",
  "END:DAYLIGHT",
  "END:VTIMEZONE",
  "BEGIN:VEVENT",
  "UID:single",
  "SUMMARY:Busy",
  "DTSTART;TZID=Pacific Standard Time:20261214T090000",
  "DTEND;TZID=Pacific Standard Time:20261214T100000",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:series",
  "SUMMARY:Busy",
  "DTSTART;TZID=Pacific Standard Time:20261201T130000",
  "DTEND;TZID=Pacific Standard Time:20261201T140000",
  "RRULE:FREQ=WEEKLY;COUNT=4",
  "EXDATE;TZID=Pacific Standard Time:20261208T130000",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:series",
  "RECURRENCE-ID;TZID=Pacific Standard Time:20261215T130000",
  "SUMMARY:Moved",
  "DTSTART;TZID=Pacific Standard Time:20261215T150000",
  "DTEND;TZID=Pacific Standard Time:20261215T160000",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:holiday",
  "SUMMARY:",
  "DTSTART;VALUE=DATE:20261224",
  "DTEND;VALUE=DATE:20261226",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:iana",
  "SUMMARY:London",
  "LOCATION:  Office ",
  "DTSTART;TZID=Europe/London:20260601T090000",
  "DTEND;TZID=Europe/London:20260601T100000",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:floating",
  "SUMMARY:Floating",
  "DTSTART:20261220T090000",
  "DTEND:20261220T090000",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:old",
  "SUMMARY:Long ago",
  "DTSTART:20250101T000000Z",
  "DTEND:20250101T010000Z",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");

const range = {
  from: new Date("2026-05-01T00:00:00Z"),
  to: new Date("2027-06-01T00:00:00Z"),
};

function byId(events: IImportedEvent[]) {
  return new Map(events.map((event) => [event.remoteId, event]));
}

test("parseIcs reads an Outlook feed: zones, series with exceptions, all-day and floating times", () => {
  const events = byId(parseIcs(outlookFeed, range, "America/New_York"));

  assert.deepEqual(events.get("single"), {
    remoteId: "single",
    title: "Busy",
    location: null,
    allDay: false,
    startsAt: new Date("2026-12-14T17:00:00Z"),
    endsAt: new Date("2026-12-14T18:00:00Z"),
  });

  const series = [...events.values()]
    .filter((event) => event.remoteId.startsWith("series/"))
    .map((event) => [
      event.title,
      !event.allDay && event.startsAt.toISOString(),
    ]);
  assert.deepEqual(series, [
    ["Busy", "2026-12-01T21:00:00.000Z"],
    ["Moved", "2026-12-15T23:00:00.000Z"],
    ["Busy", "2026-12-22T21:00:00.000Z"],
  ]);

  assert.deepEqual(events.get("holiday"), {
    remoteId: "holiday",
    title: "Busy",
    location: null,
    allDay: true,
    startDate: "2026-12-24",
    endDate: "2026-12-26",
  });
  const london = events.get("iana");
  assert(london && !london.allDay);
  assert.equal(london.startsAt.toISOString(), "2026-06-01T08:00:00.000Z");
  assert.equal(london.location, "Office");

  const floating = events.get("floating");
  assert(floating && !floating.allDay);
  assert.equal(floating.startsAt.toISOString(), "2026-12-20T14:00:00.000Z");
  assert.equal(
    floating.endsAt.getTime() - floating.startsAt.getTime(),
    30 * 60_000,
    "a zero-length event gets a default duration",
  );

  assert(!events.has("old"), "events outside the range are skipped");
});

test("parseIcs rejects text that is not a calendar", () => {
  for (const text of ["", "hello", "BEGIN:VCARD\r\nEND:VCARD"]) {
    assert.throws(() => parseIcs(text, range, "UTC"), FeedError);
  }
});

test("parseIcs skips history outside the range but keeps anything that reaches it", () => {
  const event = (...lines: string[]) => [
    "BEGIN:VEVENT",
    ...lines,
    "SUMMARY:Kept",
    "END:VEVENT",
  ];
  const feed = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    ...event("UID:old", "DTSTART:20200101T090000Z", "DTEND:20200101T100000Z"),
    ...event(
      "UID:ended",
      "DTSTART:20200101T090000Z",
      "DTEND:20200101T100000Z",
      "RRULE:FREQ=DAILY;UNTIL=20210101T000000Z",
    ),
    ...event(
      "UID:spanning",
      "DTSTART;VALUE=DATE:20200101",
      "DTEND;VALUE=DATE:20300101",
    ),
    ...event(
      "UID:open",
      "DTSTART:20200101T090000Z",
      "DTEND:20200101T100000Z",
      "RRULE:FREQ=YEARLY",
    ),
    ...event(
      "UID:folded",
      "DTSTART;TZID=Europe/Lon",
      " don:20261214T090000",
      "DTEND;TZID=Europe/London:20261214T100000",
    ),
    "END:VCALENDAR",
  ].join("\r\n");

  const ids = parseIcs(feed, range, "UTC").map((item) => item.remoteId);
  assert.deepEqual(ids.sort(), [
    "folded",
    "open/2027-01-01T09:00:00Z",
    "spanning",
  ]);
});

test("feed addresses must be public https", async () => {
  assert.equal(
    feedUrl("webcal://outlook.office365.com/owa/calendar/x/reachcalendar.ics")
      ?.href,
    "https://outlook.office365.com/owa/calendar/x/reachcalendar.ics",
  );
  for (const address of [
    "http://example.com/a.ics",
    "ftp://example.com/a.ics",
    "https://user:pass@example.com/a.ics",
    "not a url",
  ]) {
    assert.equal(feedUrl(address), null, address);
  }

  for (const address of ["8.8.8.8", "2606:4700:4700::1111", "::ffff:8.8.8.8"]) {
    assert.equal(isBlockedAddress(address), false, address);
  }
  for (const address of [
    "127.0.0.1",
    "10.1.2.3",
    "172.20.0.5",
    "192.168.1.1",
    "169.254.169.254",
    "100.100.1.1",
    "0.0.0.0",
    "::1",
    "::ffff:127.0.0.1",
    "::ffff:a00:1",
    "fd7a:115c:a1e0::1",
    "fe80::1",
  ]) {
    assert.equal(isBlockedAddress(address), true, address);
  }

  for (const address of [
    "https://127.0.0.1/feed.ics",
    "https://[::1]/feed.ics",
    "https://localhost/feed.ics",
  ]) {
    await assert.rejects(fetchFeed(new URL(address)), FeedError, address);
  }
  await assert.rejects(
    fetchFeed(new URL("http://example.com/feed.ics")),
    FeedError,
  );
});

test("SecretBox round-trips and rejects altered data or another key", () => {
  const box = new SecretBox("ab".repeat(32));
  const sealed = box.seal("https://example.com/secret.ics");
  assert.equal(box.open(sealed), "https://example.com/secret.ics");
  assert(!sealed.toString("utf8").includes("secret"));
  assert.notDeepEqual(box.seal("same"), box.seal("same"));

  const altered = Buffer.from(sealed);
  altered[altered.length - 1] ^= 1;
  assert.throws(() => box.open(altered));
  assert.throws(() => new SecretBox("cd".repeat(32)).open(sealed));
  assert.throws(() => new SecretBox("short"));
});

test("subscription input needs a name, colour and https or webcal address", () => {
  assert(
    calendarSubscriptionInputSchema.safeParse({
      name: " Work ",
      color: "#AABBCC",
      url: "webcal://example.com/a.ics",
    }).success,
  );
  for (const body of [
    { name: "Work", color: "#aabbcc", url: "http://example.com/a.ics" },
    { name: "", color: "#aabbcc", url: "https://example.com/a.ics" },
    { name: "Work", color: "#aabbcc" },
    {
      name: "Work",
      color: "#aabbcc",
      url: "https://example.com/a.ics",
      readOnly: false,
    },
  ]) {
    assert(!calendarSubscriptionInputSchema.safeParse(body).success);
  }
});

class FakeFeedReader implements ICalendarFeedReader {
  events: IImportedEvent[] = [];
  error: Error | null = null;
  urls: string[] = [];

  async read(url: URL): Promise<IImportedEvent[]> {
    this.urls.push(url.href);
    if (this.error) throw this.error;
    return this.events;
  }
}

const timed = (
  remoteId: string,
  title: string,
  hour: number,
): IImportedEvent => ({
  remoteId,
  title,
  location: null,
  allDay: false,
  startsAt: new Date(Date.UTC(2026, 11, 14, hour)),
  endsAt: new Date(Date.UTC(2026, 11, 14, hour + 1)),
});

test(
  "calendar subscriptions import a feed into a read-only calendar and resync it",
  { skip: !connectionString },
  () =>
    withTestSchema("calendar_subscriptions", async (pool) => {
      await migrate(pool);
      const auth = new AuthService(
        new PostgresUserRepository(),
        testConfig.sessionSecret,
      );
      const households = new HouseholdService(
        new PostgresHouseholdRepository(),
      );
      const member = await auth.createUser({
        email: "member@example.com",
        password,
        displayName: "Member",
        role: "admin",
        householdId: null,
      });
      const [household] = await households.create(member.id, {
        name: "Home",
        timezone: "Europe/London",
      });
      assert(household);
      const partner = await auth.createUser({
        email: "partner@example.com",
        password,
        displayName: "Partner",
        role: "member",
        householdId: household.id,
      });
      const outsider = await auth.createUser({
        email: "outsider@example.com",
        password,
        displayName: "Outsider",
        role: "member",
        householdId: null,
      });
      const memberLogin = await auth.login(member.email, password);
      const outsiderLogin = await auth.login(outsider.email, password);
      assert(memberLogin && outsiderLogin);

      const reader = new FakeFeedReader();
      const container = createTestContainer().singleton(
        Tokens.calendarFeedReader,
        () => reader,
      );
      const secretUrl = "https://example.com/owa/calendar/s3cr3t/calendar.ics";

      await withServer(createApp(container), async (base) => {
        const call = (
          path: string,
          token: string,
          method = "GET",
          body?: unknown,
        ) =>
          fetch(`${base}/api${path}`, {
            method,
            headers: {
              cookie: `session=${token}`,
              ...(body !== undefined && { "content-type": "application/json" }),
            },
            body: body === undefined ? undefined : JSON.stringify(body),
          });
        const events = async (calendarId: string) =>
          (
            await pool.query<{ remote_id: string; title: string }>(
              "SELECT remote_id, title FROM events WHERE calendar_id = $1 ORDER BY remote_id",
              [calendarId],
            )
          ).rows.map((row) => [row.remote_id, row.title]);
        const attendees = async (calendarId: string) =>
          (
            await pool.query<{ remote_id: string; users: string[] | null }>(
              `SELECT e.remote_id, array_agg(a.user_id::text ORDER BY a.user_id)
                FILTER (WHERE a.user_id IS NOT NULL) AS users
              FROM events e LEFT JOIN event_attendees a ON a.event_id = e.id
              WHERE e.calendar_id = $1 GROUP BY e.remote_id ORDER BY e.remote_id`,
              [calendarId],
            )
          ).rows.map((row) => [row.remote_id, row.users ?? []]);

        reader.error = new FeedError(
          "The calendar server answered with status 404.",
          FeedErrorKind.httpStatus,
          404,
        );
        const refused = await call(
          "/calendar-subscriptions",
          memberLogin.token,
          "POST",
          {
            name: "Work",
            color: "#AABBCC",
            url: secretUrl,
          },
        );
        assert.equal(refused.status, 422);
        assert.deepEqual(await refused.json(), {
          error: "The calendar server answered with status 404.",
          code: "FEED_UNAVAILABLE",
        });
        assert.equal(
          (
            await pool.query(
              "SELECT 1 FROM calendars WHERE source = 'external'",
            )
          ).rowCount,
          0,
          "a feed that cannot be read is not saved",
        );

        reader.error = null;
        reader.events = [
          timed("a", "Busy", 9),
          timed("b", "Busy", 11),
          {
            remoteId: "c",
            title: "Holiday",
            location: null,
            allDay: true,
            startDate: "2026-12-24",
            endDate: "2026-12-26",
          },
        ];
        const created = await call(
          "/calendar-subscriptions",
          memberLogin.token,
          "POST",
          {
            name: "Work",
            color: "#AABBCC",
            url: secretUrl.replace("https:", "webcal:"),
          },
        );
        assert.equal(created.status, 201);
        const { calendar, subscription } = (await created.json()) as {
          calendar: {
            id: string;
            source: string;
            readOnly: boolean;
            ownerUserId: string;
            color: string;
          };
          subscription: ICalendarSubscription;
        };
        assert.deepEqual(
          [
            calendar.source,
            calendar.readOnly,
            calendar.ownerUserId,
            calendar.color,
          ],
          ["external", true, member.id, "#aabbcc"],
        );
        assert.equal(subscription.calendarId, calendar.id);
        assert(subscription.lastSyncedAt);
        assert.equal(subscription.lastError, null);
        assert.equal(
          reader.urls.at(-1),
          secretUrl,
          "webcal is fetched over https",
        );
        assert.deepEqual(await events(calendar.id), [
          ["a", "Busy"],
          ["b", "Busy"],
          ["c", "Holiday"],
        ]);
        assert.deepEqual(subscription.attendeeUserIds, [member.id]);
        assert.deepEqual(
          await attendees(calendar.id),
          [
            ["a", [member.id]],
            ["b", [member.id]],
            ["c", [member.id]],
          ],
          "imported events are for the member who subscribed by default",
        );

        const stored = await pool.query<{ encrypted_url: Buffer }>(
          "SELECT encrypted_url FROM calendar_subscriptions",
        );
        assert(
          !stored.rows[0].encrypted_url.toString("latin1").includes("s3cr3t"),
        );

        const listed = await call("/calendar-subscriptions", memberLogin.token);
        const subscriptions = (await listed.json()) as Record<
          string,
          unknown
        >[];
        assert.equal(subscriptions.length, 1);
        assert(!JSON.stringify(subscriptions).includes("s3cr3t"));

        const write = await call("/events", memberLogin.token, "POST", {
          calendarId: calendar.id,
          title: "Mine",
          allDay: false,
          startsAt: "2026-12-14T09:00:00.000Z",
          endsAt: "2026-12-14T10:00:00.000Z",
        });
        assert.equal(write.status, 403, "imported calendars stay read-only");

        reader.events = [timed("a", "Moved", 10), timed("d", "New", 15)];
        const synced = await call(
          `/calendar-subscriptions/${subscription.id}/sync`,
          memberLogin.token,
          "POST",
        );
        assert.equal(synced.status, 200);
        assert.deepEqual(await events(calendar.id), [
          ["a", "Moved"],
          ["d", "New"],
        ]);
        assert.deepEqual(await attendees(calendar.id), [
          ["a", [member.id]],
          ["d", [member.id]],
        ]);

        const forPartner = await call(
          `/calendar-subscriptions/${subscription.id}`,
          memberLogin.token,
          "PATCH",
          { attendeeUserIds: [partner.id, partner.id.toUpperCase()] },
        );
        assert.equal(forPartner.status, 200);
        assert.deepEqual(
          ((await forPartner.json()) as ICalendarSubscription).attendeeUserIds,
          [partner.id],
        );
        assert.deepEqual(await attendees(calendar.id), [
          ["a", [partner.id]],
          ["d", [partner.id]],
        ]);
        const notMember = await call(
          `/calendar-subscriptions/${subscription.id}`,
          memberLogin.token,
          "PATCH",
          { attendeeUserIds: [outsider.id] },
        );
        assert.equal(notMember.status, 422);
        assert.equal(
          (
            await call(
              `/calendar-subscriptions/${subscription.id}`,
              outsiderLogin.token,
              "PATCH",
              { attendeeUserIds: [] },
            )
          ).status,
          404,
        );
        assert.deepEqual(await attendees(calendar.id), [
          ["a", [partner.id]],
          ["d", [partner.id]],
        ]);

        reader.error = new FeedError(
          "The calendar server took too long to answer.",
          FeedErrorKind.timeout,
        );
        const failed = (await (
          await call(
            `/calendar-subscriptions/${subscription.id}/sync`,
            memberLogin.token,
            "POST",
          )
        ).json()) as ICalendarSubscription;
        assert.equal(
          failed.lastError,
          "The calendar server took too long to answer.",
        );
        assert.deepEqual(
          await events(calendar.id),
          [
            ["a", "Moved"],
            ["d", "New"],
          ],
          "a failed sync keeps the last events",
        );
        const logger = container.resolve(Tokens.logger) as MockLogger;
        const unavailable = logger.find("feed.sync").at(-1);
        assert.equal(unavailable?.level, "warn");
        assert.equal(unavailable?.["feed.outcome"], "unavailable");
        assert.equal(unavailable?.["feed.error_kind"], FeedErrorKind.timeout);
        assert.equal(unavailable?.["feed.trigger"], "manual");
        assert.equal(unavailable?.["feed.subscription_id"], subscription.id);

        reader.error = new Error(`connect failed for ${secretUrl}`);
        await call(
          `/calendar-subscriptions/${subscription.id}/sync`,
          memberLogin.token,
          "POST",
        );
        const failedRead = logger.find("feed.sync").at(-1);
        assert.equal(failedRead?.level, "error");
        assert.equal(failedRead?.["error.type"], "Error");
        assert(
          !logger.output.includes("s3cr3t") &&
            !logger.output.includes("example.com"),
          "logs never hold the feed address or its host",
        );

        assert.equal(
          (
            await call(
              `/calendar-subscriptions/${subscription.id}/sync`,
              outsiderLogin.token,
              "POST",
            )
          ).status,
          404,
        );
        assert.equal(
          (
            await call(
              `/calendar-subscriptions/${randomUUID()}/sync`,
              memberLogin.token,
              "POST",
            )
          ).status,
          404,
        );

        reader.error = null;
        reader.events = [timed("e", "Hourly", 8)];
        await container.resolve(CalendarSubscriptionService).syncAll();
        assert.deepEqual(await events(calendar.id), [["e", "Hourly"]]);
        const scheduled = logger.find("feed.sync").at(-1);
        assert.equal(scheduled?.["feed.trigger"], "scheduled");
        assert.equal(scheduled?.["feed.event_count"], 1);
        assert.deepEqual(
          await attendees(calendar.id),
          [["e", [partner.id]]],
          "new events get the chosen attendees",
        );
        const [after] = (await (
          await call("/calendar-subscriptions", memberLogin.token)
        ).json()) as ICalendarSubscription[];
        assert.equal(after.lastError, null);

        assert.equal(
          (await call(`/calendars/${calendar.id}`, memberLogin.token, "DELETE"))
            .status,
          204,
        );
        assert.equal(
          (await pool.query("SELECT 1 FROM calendar_subscriptions")).rowCount,
          0,
          "removing the calendar removes its subscription",
        );
      });
    }),
);
