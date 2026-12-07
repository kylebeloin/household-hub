import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createApp } from "../src/app";
import { migrate } from "../src/db/migrate";
import type {
  CalendarEvent,
  CalendarEventOccurrence,
  ICalendar,
} from "../src/models/calendar";
import { PostgresHouseholdRepository } from "../src/repositories/household";
import { PostgresUserRepository } from "../src/repositories/user";
import { AuthService } from "../src/services/auth";
import {
  calendarEventInputSchema,
  calendarEventRangeSchema,
  calendarInputSchema,
  calendarUpdateSchema,
} from "../src/services/calendar";
import { HouseholdService } from "../src/services/household";
import { createTestContainer } from "./testContainer";
import { connectionString, withTestSchema } from "./testDatabase";
import { withServer } from "./testServer";

const password = "correct horse battery";

test("calendar schemas trim names, lowercase colours and require a nonempty update", () => {
  assert.deepEqual(
    calendarInputSchema.parse({ name: " Kids ", color: "#AABBCC" }),
    { name: "Kids", color: "#aabbcc" },
  );
  for (const body of [
    { name: "", color: "#aabbcc" },
    { name: "x".repeat(101), color: "#aabbcc" },
    { name: "X", color: "red" },
    { name: "X", color: "#aabbcc", ownerUserId: "bad" },
    { name: "X", color: "#aabbcc", readOnly: true },
  ]) {
    assert(!calendarInputSchema.safeParse(body).success);
  }
  assert(!calendarUpdateSchema.safeParse({}).success);
  assert(calendarUpdateSchema.safeParse({ ownerUserId: null }).success);
});

test("event schema normalizes instants and rejects mixed or reversed times", () => {
  const calendarId = randomUUID().toUpperCase();
  const attendee = randomUUID();
  assert.deepEqual(
    calendarEventInputSchema.parse({
      calendarId,
      title: " Dentist ",
      location: " ",
      allDay: false,
      startsAt: "2026-12-06T09:00:00-05:00",
      endsAt: "2026-12-06T10:00:00-05:00",
      attendeeUserIds: [attendee, attendee.toUpperCase()],
    }),
    {
      calendarId: calendarId.toLowerCase(),
      title: "Dentist",
      location: null,
      allDay: false,
      startsAt: "2026-12-06T14:00:00.000Z",
      endsAt: "2026-12-06T15:00:00.000Z",
      attendeeUserIds: [attendee],
    },
  );
  assert(
    calendarEventInputSchema.safeParse({
      calendarId,
      title: "Holiday",
      allDay: true,
      startDate: "2026-12-24",
      endDate: "2026-12-26",
      timezone: "Europe/London",
    }).success,
  );
  const timed = {
    calendarId,
    title: "X",
    allDay: false,
    startsAt: "2026-12-06T10:00:00Z",
    endsAt: "2026-12-06T11:00:00Z",
  };
  for (const body of [
    { ...timed, endsAt: timed.startsAt },
    { ...timed, startsAt: "2026-12-06T10:00:00" },
    { ...timed, startDate: "2026-12-06" },
    { ...timed, allDay: true },
    { ...timed, timezone: "+01:00" },
    { ...timed, title: " " },
    { ...timed, rrule: "FREQ=DAILY" },
    {
      calendarId,
      title: "X",
      allDay: true,
      startDate: "2026-12-06",
      endDate: "2026-12-06",
    },
  ]) {
    assert(!calendarEventInputSchema.safeParse(body).success);
  }
});

test("event range schema caps the span and parses calendar ids", () => {
  const id = randomUUID();
  assert.deepEqual(
    calendarEventRangeSchema.parse({
      from: "2026-12-01T00:00:00Z",
      to: "2027-01-12T00:00:00Z",
      calendarIds: `${id.toUpperCase()},${id}`,
    }),
    {
      from: "2026-12-01T00:00:00.000Z",
      to: "2027-01-12T00:00:00.000Z",
      calendarIds: [id, id],
    },
  );
  for (const query of [
    {},
    { from: "2026-12-01T00:00:00Z" },
    { from: "2026-12-02T00:00:00Z", to: "2026-12-01T00:00:00Z" },
    { from: "2026-12-01T00:00:00Z", to: "2027-02-02T00:00:01Z" },
    { from: "2026-12-01T00:00:00Z", to: "2026-12-02T00:00:00Z", x: "1" },
    {
      from: "2026-12-01T00:00:00Z",
      to: "2026-12-02T00:00:00Z",
      calendarIds: "bad",
    },
  ]) {
    assert(!calendarEventRangeSchema.safeParse(query).success);
  }
});

test(
  "PostgreSQL calendars and events are household-scoped, validated and cascade",
  { skip: !connectionString },
  () =>
    withTestSchema("calendar", async (pool) => {
      await migrate(pool);
      const auth = new AuthService(
        new PostgresUserRepository(),
        "test-secret-with-at-least-32-characters",
      );
      const createUser = (
        email: string,
        role: "admin" | "member",
        householdId: string | null = null,
      ) =>
        auth.createUser({
          email,
          password,
          role,
          householdId,
          displayName: email,
        });
      const actor = await createUser("actor@example.com", "admin");
      const outsider = await createUser("outsider@example.com", "admin");
      const households = new HouseholdService(
        new PostgresHouseholdRepository(),
      );
      const [household] = await households.create(actor.id, {
        name: "Home",
        timezone: "America/New_York",
      });
      const [other] = await households.create(outsider.id, {
        name: "Other",
        timezone: "UTC",
      });
      assert(household && other);
      const member = await createUser(
        "member@example.com",
        "member",
        household.id,
      );
      const actorLogin = await auth.login(actor.email, password);
      const outsiderLogin = await auth.login(outsider.email, password);
      assert(actorLogin && outsiderLogin);

      await withServer(createApp(createTestContainer()), async (base) => {
        const request = (
          path: string,
          method = "GET",
          body?: unknown,
          token = actorLogin.token,
          expected?: string,
        ) =>
          fetch(base + path, {
            method,
            headers: {
              cookie: `session=${token}`,
              "content-type": "application/json",
              ...(expected === undefined ? {} : { "x-household-id": expected }),
            },
            body: body === undefined ? undefined : JSON.stringify(body),
          });
        const json = async <T>(response: Response, status = 200) => {
          assert.equal(response.status, status);
          return (await response.json()) as T;
        };

        assert.equal((await fetch(`${base}/api/calendars`)).status, 401);
        assert.equal((await fetch(`${base}/api/events`)).status, 401);

        const [family] = await json<ICalendar[]>(
          await request("/api/calendars"),
        );
        assert.equal(family.name, "Family");
        assert.equal(family.householdId, household.id);
        assert.equal(family.source, "local");
        assert.equal(family.readOnly, false);
        assert.equal(
          (await json<ICalendar[]>(await request("/api/calendars"))).length,
          1,
        );
        const [otherFamily] = await json<ICalendar[]>(
          await request(
            "/api/calendars",
            "GET",
            undefined,
            outsiderLogin.token,
          ),
        );
        assert.notEqual(otherFamily.id, family.id);

        const kids = await json<ICalendar>(
          await request("/api/calendars", "POST", {
            name: " Kids ",
            color: "#AABBCC",
            ownerUserId: member.id,
          }),
          201,
        );
        assert.equal(kids.name, "Kids");
        assert.equal(kids.color, "#aabbcc");
        assert.equal(kids.ownerUserId, member.id);
        assert.equal(
          (
            await request("/api/calendars", "POST", {
              name: "X",
              color: "#000000",
              ownerUserId: outsider.id,
            })
          ).status,
          422,
        );
        assert.equal(
          (await request(`/api/calendars/${kids.id}`, "PATCH", {})).status,
          400,
        );
        const renamed = await json<ICalendar>(
          await request(`/api/calendars/${kids.id}`, "PATCH", {
            name: "Children",
            ownerUserId: null,
          }),
        );
        assert.equal(renamed.name, "Children");
        assert.equal(renamed.ownerUserId, null);
        assert.equal(renamed.color, "#aabbcc");
        for (const method of ["PATCH", "DELETE"]) {
          assert.equal(
            (
              await request(
                `/api/calendars/${otherFamily.id}`,
                method,
                method === "PATCH" ? { name: "Mine" } : undefined,
              )
            ).status,
            404,
          );
        }
        assert.equal(
          (
            await request(
              "/api/calendars",
              "GET",
              undefined,
              undefined,
              other.id,
            )
          ).status,
          409,
        );

        const dentist = await json<CalendarEvent>(
          await request("/api/events", "POST", {
            calendarId: family.id,
            title: "Dentist",
            allDay: false,
            startsAt: "2026-12-06T09:00:00-05:00",
            endsAt: "2026-12-06T10:00:00-05:00",
            attendeeUserIds: [member.id, actor.id],
          }),
          201,
        );
        assert.deepEqual(dentist, {
          id: dentist.id,
          calendarId: family.id,
          title: "Dentist",
          location: null,
          timezone: "America/New_York",
          rrule: null,
          attendeeUserIds: [actor.id, member.id].sort(),
          createdBy: actor.id,
          createdAt: dentist.createdAt,
          updatedAt: dentist.updatedAt,
          allDay: false,
          startsAt: "2026-12-06T14:00:00.000Z",
          endsAt: "2026-12-06T15:00:00.000Z",
        });
        const holiday = await json<CalendarEvent>(
          await request("/api/events", "POST", {
            calendarId: kids.id,
            title: "Holiday",
            allDay: true,
            startDate: "2026-12-24",
            endDate: "2026-12-26",
          }),
          201,
        );
        assert(holiday.allDay);
        assert.equal(holiday.startDate, "2026-12-24");
        assert.equal(holiday.endDate, "2026-12-26");

        const timed = {
          calendarId: family.id,
          title: "X",
          allDay: false,
          startsAt: "2026-12-07T10:00:00Z",
          endsAt: "2026-12-07T11:00:00Z",
        };
        assert.equal(
          (
            await request("/api/events", "POST", {
              ...timed,
              calendarId: otherFamily.id,
            })
          ).status,
          422,
        );
        assert.equal(
          (
            await request("/api/events", "POST", {
              ...timed,
              attendeeUserIds: [outsider.id],
            })
          ).status,
          422,
        );
        assert.equal(
          (
            await request("/api/events", "POST", {
              ...timed,
              endsAt: timed.startsAt,
            })
          ).status,
          400,
        );

        const list = async (query: string) =>
          (
            await json<CalendarEvent[]>(await request(`/api/events?${query}`))
          ).map((event) => event.id);
        const december = "from=2026-12-01T00:00:00Z&to=2027-01-01T00:00:00Z";
        assert.deepEqual(await list(december), [dentist.id, holiday.id]);
        assert.deepEqual(await list(`${december}&calendarIds=${kids.id}`), [
          holiday.id,
        ]);
        // Midnight on the 24th in New York is 05:00 UTC.
        assert.deepEqual(
          await list("from=2026-12-24T04:00:00Z&to=2026-12-24T05:00:00Z"),
          [],
        );
        assert.deepEqual(
          await list("from=2026-12-24T05:00:00Z&to=2026-12-24T06:00:00Z"),
          [holiday.id],
        );
        assert.deepEqual(
          await list("from=2026-12-06T15:00:00Z&to=2026-12-07T00:00:00Z"),
          [],
        );
        for (const query of [
          "",
          "from=2026-12-01T00:00:00Z",
          "from=2026-12-01T00:00:00Z&to=2027-03-01T00:00:00Z",
          `${december}&calendarIds=bad`,
        ]) {
          assert.equal((await request(`/api/events?${query}`)).status, 400);
        }
        assert.deepEqual(
          await json<CalendarEvent[]>(
            await request(
              `/api/events?${december}`,
              "GET",
              undefined,
              outsiderLogin.token,
            ),
          ),
          [],
        );

        assert.deepEqual(
          await json<CalendarEvent>(await request(`/api/events/${dentist.id}`)),
          dentist,
        );
        assert.equal((await request("/api/events/bad")).status, 400);
        for (const id of [dentist.id, randomUUID()]) {
          for (const method of ["GET", "PUT", "DELETE"]) {
            assert.equal(
              (
                await request(
                  `/api/events/${id}`,
                  method,
                  method === "PUT"
                    ? { ...timed, calendarId: otherFamily.id }
                    : undefined,
                  outsiderLogin.token,
                )
              ).status,
              404,
            );
          }
        }

        const replaced = await json<CalendarEvent>(
          await request(`/api/events/${dentist.id}`, "PUT", {
            calendarId: kids.id,
            title: "Dentist (all day)",
            location: "Main St",
            allDay: true,
            startDate: "2026-12-06",
            endDate: "2026-12-07",
            timezone: "Europe/London",
          }),
        );
        assert.equal(replaced.calendarId, kids.id);
        assert.equal(replaced.location, "Main St");
        assert.equal(replaced.timezone, "Europe/London");
        assert.deepEqual(replaced.attendeeUserIds, []);
        assert.equal(replaced.createdBy, actor.id);
        assert(replaced.allDay);
        assert.equal(replaced.startDate, "2026-12-06");

        const settings = async (body: unknown) =>
          request("/api/me/settings", "PATCH", body);
        assert.equal(
          (await settings({ hiddenCalendarIds: [otherFamily.id] })).status,
          422,
        );
        assert.deepEqual(
          (
            await json<{ hiddenCalendarIds: string[] }>(
              await settings({ hiddenCalendarIds: [kids.id, family.id] }),
            )
          ).hiddenCalendarIds,
          [kids.id, family.id].sort(),
        );
        assert.deepEqual(
          (
            await json<{ hiddenCalendarIds: string[] }>(
              await settings({ hiddenCalendarIds: [kids.id] }),
            )
          ).hiddenCalendarIds,
          [kids.id],
        );
        assert.deepEqual(
          (
            await json<{ settings: { hiddenCalendarIds: string[] } }>(
              await request("/api/auth/me"),
            )
          ).settings.hiddenCalendarIds,
          [kids.id],
        );

        await pool.query(
          "UPDATE calendars SET read_only = true WHERE id = $1",
          [kids.id],
        );
        assert.equal(
          (
            await request("/api/events", "POST", {
              ...timed,
              calendarId: kids.id,
            })
          ).status,
          403,
        );
        assert.equal(
          (await request(`/api/events/${holiday.id}`, "PUT", timed)).status,
          403,
        );
        assert.equal(
          (await request(`/api/events/${holiday.id}`, "DELETE")).status,
          403,
        );
        assert.equal((await request(`/api/events/${holiday.id}`)).status, 200);

        const removed = await request(`/api/calendars/${kids.id}`, "DELETE");
        assert.equal(removed.status, 204);
        assert.deepEqual(await list(december), []);
        assert.deepEqual(
          (
            await json<{ settings: { hiddenCalendarIds: string[] } }>(
              await request("/api/auth/me"),
            )
          ).settings.hiddenCalendarIds,
          [],
        );

        const party = await json<CalendarEvent>(
          await request("/api/events", "POST", {
            ...timed,
            attendeeUserIds: [member.id],
          }),
          201,
        );
        await pool.query("UPDATE users SET household_id = $1 WHERE id = $2", [
          other.id,
          member.id,
        ]);
        assert.deepEqual(
          (await json<CalendarEvent>(await request(`/api/events/${party.id}`)))
            .attendeeUserIds,
          [],
        );
        assert.equal(
          (await request(`/api/events/${party.id}`, "DELETE")).status,
          204,
        );
        assert.equal(
          (await request(`/api/events/${party.id}`, "DELETE")).status,
          404,
        );

        const swimInput = {
          calendarId: family.id,
          title: "Swim",
          allDay: false,
          startsAt: "2027-03-01T09:00:00-05:00",
          endsAt: "2027-03-01T10:00:00-05:00",
          timezone: "America/New_York",
          rrule: "freq=weekly;byday=mo;count=6",
        };
        for (const [body, status] of [
          [{ ...swimInput, timezone: undefined }, 400],
          [{ ...swimInput, rrule: "FREQ=HOURLY" }, 400],
          [
            {
              ...swimInput,
              startsAt: "2027-03-02T09:00:00-05:00",
              endsAt: "2027-03-02T10:00:00-05:00",
            },
            422,
          ],
        ] as const) {
          assert.equal(
            (await request("/api/events", "POST", body)).status,
            status,
          );
        }
        const swim = await json<CalendarEvent>(
          await request("/api/events", "POST", swimInput),
          201,
        );
        assert.equal(swim.rrule, "FREQ=WEEKLY;COUNT=6;BYDAY=MO");
        const spring = "from=2027-02-01T00:00:00Z&to=2027-04-01T00:00:00Z";
        const occurrences = async () =>
          (
            await json<CalendarEventOccurrence[]>(
              await request(`/api/events?${spring}`),
            )
          ).map((occurrence) => [
            occurrence.id === swim.id ? "swim" : "next",
            occurrence.originalStart,
            occurrence.allDay ? occurrence.startDate : occurrence.startsAt,
          ]);
        assert.deepEqual(await occurrences(), [
          ["swim", "2027-03-01T14:00:00.000Z", "2027-03-01T14:00:00.000Z"],
          ["swim", "2027-03-08T14:00:00.000Z", "2027-03-08T14:00:00.000Z"],
          ["swim", "2027-03-15T13:00:00.000Z", "2027-03-15T13:00:00.000Z"],
          ["swim", "2027-03-22T13:00:00.000Z", "2027-03-22T13:00:00.000Z"],
          ["swim", "2027-03-29T13:00:00.000Z", "2027-03-29T13:00:00.000Z"],
        ]);

        const occurrence = (key: string, kind = "occurrences") =>
          `/api/events/${swim.id}/${kind}/${key}`;
        assert.equal(
          (await request(occurrence("2027-03-08T14:00:00.000Z"), "DELETE"))
            .status,
          204,
        );
        assert.equal(
          (await request(occurrence("2027-03-09T14:00:00.000Z"), "DELETE"))
            .status,
          404,
        );
        assert.equal((await request(occurrence("soon"), "DELETE")).status, 400);
        assert.equal(
          (
            await request(occurrence("2027-03-15T13:00:00.000Z"), "PUT", {
              title: "Swim",
              allDay: true,
              startDate: "2027-03-19",
              endDate: "2027-03-20",
            })
          ).status,
          422,
        );
        const moved = await json<CalendarEventOccurrence>(
          await request(occurrence("2027-03-15T13:00:00.000Z"), "PUT", {
            title: "Swim (moved)",
            allDay: false,
            startsAt: "2027-03-19T13:00:00Z",
            endsAt: "2027-03-19T14:00:00Z",
          }),
        );
        assert.equal(moved.originalStart, "2027-03-15T13:00:00.000Z");
        assert.equal(moved.title, "Swim (moved)");
        await request(occurrence("2027-04-05T13:00:00.000Z"), "PUT", {
          title: "Swim",
          allDay: false,
          startsAt: "2027-03-31T13:00:00Z",
          endsAt: "2027-03-31T14:00:00Z",
        });
        assert.deepEqual(await occurrences(), [
          ["swim", "2027-03-01T14:00:00.000Z", "2027-03-01T14:00:00.000Z"],
          ["swim", "2027-03-15T13:00:00.000Z", "2027-03-19T13:00:00.000Z"],
          ["swim", "2027-03-22T13:00:00.000Z", "2027-03-22T13:00:00.000Z"],
          ["swim", "2027-03-29T13:00:00.000Z", "2027-03-29T13:00:00.000Z"],
          ["swim", "2027-04-05T13:00:00.000Z", "2027-03-31T13:00:00.000Z"],
        ]);

        const evening = await json<CalendarEvent>(
          await request(
            occurrence("2027-03-22T13:00:00.000Z", "following"),
            "PUT",
            {
              ...swimInput,
              title: "Swim (evening)",
              startsAt: "2027-03-22T18:00:00-04:00",
              endsAt: "2027-03-22T19:00:00-04:00",
              rrule: "FREQ=WEEKLY;BYDAY=MO;COUNT=3",
            },
          ),
        );
        assert.notEqual(evening.id, swim.id);
        const cutSwim = await json<CalendarEvent>(
          await request(`/api/events/${swim.id}`),
        );
        assert.equal(
          cutSwim.rrule,
          "FREQ=WEEKLY;UNTIL=20270315T130000Z;BYDAY=MO",
        );
        assert.deepEqual(await occurrences(), [
          ["swim", "2027-03-01T14:00:00.000Z", "2027-03-01T14:00:00.000Z"],
          ["swim", "2027-03-15T13:00:00.000Z", "2027-03-19T13:00:00.000Z"],
          ["next", "2027-03-22T22:00:00.000Z", "2027-03-22T22:00:00.000Z"],
          ["next", "2027-03-29T22:00:00.000Z", "2027-03-29T22:00:00.000Z"],
        ]);
        assert.equal(
          (
            await request(
              `/api/events/${evening.id}/following/2027-03-29T22:00:00.000Z`,
              "DELETE",
            )
          ).status,
          204,
        );
        assert.equal(
          (await occurrences()).filter(([series]) => series === "next").length,
          1,
        );
        assert.equal(
          (
            await request(
              `/api/events/${evening.id}/following/2027-03-22T22:00:00.000Z`,
              "DELETE",
            )
          ).status,
          204,
        );
        assert.equal((await request(`/api/events/${evening.id}`)).status, 404);

        assert(!cutSwim.allDay);
        const rename = {
          calendarId: cutSwim.calendarId,
          title: "Swimming",
          allDay: false,
          startsAt: cutSwim.startsAt,
          endsAt: cutSwim.endsAt,
          timezone: cutSwim.timezone,
          rrule: cutSwim.rrule,
        };
        await json(await request(`/api/events/${swim.id}`, "PUT", rename));
        assert.deepEqual(
          (await occurrences()).map(([, key]) => key),
          ["2027-03-01T14:00:00.000Z", "2027-03-15T13:00:00.000Z"],
        );
        await json(
          await request(`/api/events/${swim.id}`, "PUT", {
            ...rename,
            startsAt: "2027-03-01T15:00:00Z",
            endsAt: "2027-03-01T16:00:00Z",
            rrule: "FREQ=WEEKLY;BYDAY=MO;COUNT=2",
          }),
        );
        assert.deepEqual(
          (await occurrences()).map(([, , start]) => start),
          ["2027-03-01T15:00:00.000Z", "2027-03-08T15:00:00.000Z"],
        );
        assert.equal(
          (
            await pool.query(
              "SELECT 1 FROM event_exceptions WHERE event_id = $1",
              [swim.id],
            )
          ).rowCount,
          0,
        );
      });

      for (const sql of [
        "UPDATE events SET start_date = '2026-12-01' WHERE calendar_id = $1",
        "UPDATE events SET ends_at = starts_at WHERE calendar_id = $1",
        "UPDATE events SET all_day = true WHERE calendar_id = $1",
        "UPDATE events SET title = ' x ' WHERE calendar_id = $1",
      ]) {
        const calendarId = (
          await pool.query<{ id: string }>(
            "SELECT id FROM calendars WHERE household_id = $1",
            [household.id],
          )
        ).rows[0].id;
        await pool.query(
          `INSERT INTO events (id, calendar_id, title, all_day, starts_at, ends_at, timezone)
           VALUES ($1, $2, 'Probe', false, now(), now() + interval '1 hour', 'UTC')`,
          [randomUUID(), calendarId],
        );
        await assert.rejects(pool.query(sql, [calendarId]));
      }
      await pool.query("DELETE FROM households WHERE id = $1", [household.id]);
      assert.equal(
        (
          await pool.query(
            "SELECT e.id FROM events e LEFT JOIN calendars c ON c.id = e.calendar_id WHERE c.id IS NULL",
          )
        ).rowCount,
        0,
      );
      assert.equal(
        (
          await pool.query("SELECT id FROM calendars WHERE household_id = $1", [
            household.id,
          ])
        ).rowCount,
        0,
      );
    }),
);
