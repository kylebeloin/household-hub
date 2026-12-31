import type {
  ICalendarEventService,
  ICalendarService,
  IChoreService,
  IGroceryService,
  IHouseholdService,
  ITodoService,
  IUserSettingsService,
} from "../controllers";
import type { IDatabaseConnection } from "../db/Database";
import type { AuthService } from "../services/auth";
import {
  calendarEventInputSchema,
  occurrenceInputSchema,
  occurrenceKeySchema,
} from "../services/calendar";
import { choreInputSchema } from "../services/chore";
import { unwrap } from "../utils/unwrap";

export const seedEmailDomain = "household.test";
export const seedPassword = "household-hub-seed";

const timeZone = "America/New_York";

interface ISeedServices {
  auth: AuthService;
  households: IHouseholdService;
  userSettings: IUserSettingsService;
  calendars: ICalendarService;
  calendarEvents: ICalendarEventService;
  todos: ITodoService;
  groceries: IGroceryService;
  chores: IChoreService;
  db: IDatabaseConnection;
}

const people = {
  alex: { displayName: "Alex Rivera", color: "#2563eb" },
  sam: { displayName: "Sam Rivera", color: "#db2777" },
  // A long name and no colour, to exercise wrapping and the fallback colour.
  jordan: { displayName: "Jordan Alexander-Whitfield", color: null },
  // A light colour, so the avatar switches to dark text.
  riley: { displayName: "Riley", color: "#facc15" },
} as const;
type Person = keyof typeof people;

/** A small seeded PRNG (mulberry32), so every run builds the same data. */
function random(seed: number) {
  let state = seed;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    pick: <T>(items: readonly T[]): T =>
      items[Math.floor(next() * items.length)],
  };
}

const today = Temporal.Now.plainDateISO(timeZone);
const day = (offset: number) => today.add({ days: offset });

/** The latest `dayOfWeek` (1 Monday … 7 Sunday) on or before `date`. */
function onOrBefore(date: Temporal.PlainDate, dayOfWeek: number) {
  return date.subtract({ days: (date.dayOfWeek - dayOfWeek + 7) % 7 });
}

/** The `nth` `dayOfWeek` of `date`'s month. */
function nthWeekday(date: Temporal.PlainDate, nth: number, dayOfWeek: number) {
  const first = date.with({ day: 1 });
  return first.add({
    days: ((dayOfWeek - first.dayOfWeek + 7) % 7) + (nth - 1) * 7,
  });
}

function untilUtc(date: Temporal.PlainDate): string {
  return `${date.toString().replaceAll("-", "")}T000000Z`;
}

interface ITimedSpec {
  calendar: string;
  title: string;
  date: Temporal.PlainDate;
  start: string;
  /** Minutes. */
  length: number;
  who?: Person[];
  location?: string;
  rrule?: string;
  timezone?: string;
}

interface IAllDaySpec {
  calendar: string;
  title: string;
  date: Temporal.PlainDate;
  days: number;
  who?: Person[];
  location?: string;
  rrule?: string;
}

const oneOffEvents: {
  calendar: string;
  title: string;
  who: Person[];
  location?: string;
}[] = [
  { calendar: "Family", title: "Grocery run", who: ["alex"] },
  {
    calendar: "Family",
    title: "Dinner with the Parkers",
    who: ["alex", "sam"],
    location: "12 Elm Street",
  },
  {
    calendar: "Kids",
    title: "Dentist",
    who: ["riley", "sam"],
    location: "Bright Smiles Dental",
  },
  { calendar: "Kids", title: "Birthday party", who: ["riley"] },
  { calendar: "Kids", title: "Playdate", who: ["riley", "jordan"] },
  {
    calendar: "Alex",
    title: "Haircut",
    who: ["alex"],
    location: "Main St Barbers",
  },
  { calendar: "Alex", title: "Call with Mom", who: ["alex"] },
  { calendar: "Sam's work", title: "Quarterly planning", who: ["sam"] },
  { calendar: "Sam's work", title: "1:1 with manager", who: ["sam"] },
  {
    calendar: "Sam's work",
    title: "Client lunch",
    who: ["sam"],
    location: "Café Rosa",
  },
  {
    calendar: "School",
    title: "Parent-teacher conference",
    who: ["sam", "alex", "riley"],
  },
  { calendar: "School", title: "Field trip permission due", who: ["riley"] },
  { calendar: "Family", title: "Plumber visit", who: [] },
  {
    calendar: "Family",
    title: "Car service",
    who: ["jordan"],
    location: "Lakeside Auto",
  },
  {
    calendar: "Family",
    title:
      "Neighbourhood association meeting about the new community garden and parking changes",
    who: ["alex", "jordan"],
    location: "Community centre, room 2",
  },
];

/** Builds a household with four members and a few months of data around today. */
export async function seedHousehold(services: ISeedServices) {
  const rng = random(20261207);
  const ids = {} as Record<Person, string>;

  const admin = await services.auth.createUser({
    email: `alex@${seedEmailDomain}`,
    displayName: people.alex.displayName,
    role: "admin",
    householdId: null,
    password: seedPassword,
  });
  ids.alex = admin.id;
  const household = unwrap(
    await services.households.create(admin.id, {
      name: "The Rivera House",
      timezone: timeZone,
    }),
  );
  for (const person of ["sam", "jordan", "riley"] as const) {
    const member = unwrap(
      await services.households.addMember(admin.id, {
        email: `${person}@${seedEmailDomain}`,
        displayName: people[person].displayName,
        password: seedPassword,
      }),
    );
    ids[person] = member.id;
  }
  for (const person of Object.keys(people) as Person[]) {
    const { color } = people[person];
    if (color)
      unwrap(await services.userSettings.update(ids[person], { color }));
  }
  const members = (who: Person[] = []) => who.map((person) => ids[person]);

  // Calendars: the default one is created on first listing.
  const calendarIds = new Map<string, string>();
  for (const calendar of unwrap(await services.calendars.list(admin.id)))
    calendarIds.set(calendar.name, calendar.id);
  for (const calendar of [
    { name: "Alex", color: "#ef4444", ownerUserId: ids.alex },
    { name: "Sam's work", color: "#10b981", ownerUserId: ids.sam },
    { name: "Kids", color: "#f59e0b", ownerUserId: null },
    { name: "School", color: "#8b5cf6", ownerUserId: ids.riley },
  ]) {
    const created = unwrap(await services.calendars.create(admin.id, calendar));
    calendarIds.set(created.name, created.id);
  }
  const calendarId = (name: string) => calendarIds.get(name)!;

  let eventCount = 0;
  async function timed(spec: ITimedSpec) {
    const zone = spec.timezone ?? timeZone;
    const start = spec.date
      .toZonedDateTime({
        timeZone: zone,
        plainTime: Temporal.PlainTime.from(spec.start),
      })
      .toInstant();
    const input = calendarEventInputSchema.parse({
      allDay: false,
      calendarId: calendarId(spec.calendar),
      title: spec.title,
      location: spec.location ?? null,
      timezone: zone,
      rrule: spec.rrule ?? null,
      attendeeUserIds: members(spec.who),
      startsAt: start.toString(),
      endsAt: start.add({ minutes: spec.length }).toString(),
    });
    const event = unwrap(await services.calendarEvents.create(admin.id, input));
    eventCount++;
    return event;
  }
  const at = (date: Temporal.PlainDate, time: string) =>
    date
      .toZonedDateTime({ timeZone, plainTime: Temporal.PlainTime.from(time) })
      .toInstant();
  async function allDay(spec: IAllDaySpec) {
    const input = calendarEventInputSchema.parse({
      allDay: true,
      calendarId: calendarId(spec.calendar),
      title: spec.title,
      location: spec.location ?? null,
      timezone: timeZone,
      rrule: spec.rrule ?? null,
      attendeeUserIds: members(spec.who),
      startDate: spec.date.toString(),
      endDate: spec.date.add({ days: spec.days }).toString(),
    });
    unwrap(await services.calendarEvents.create(admin.id, input));
    eventCount++;
  }

  // Repeating events, started well before the visible range.
  const past = day(-70);
  await timed({
    calendar: "Sam's work",
    title: "Team standup",
    date: onOrBefore(past, 1),
    start: "09:00",
    length: 15,
    who: ["sam"],
    rrule: "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR",
  });
  const soccer = await timed({
    calendar: "Kids",
    title: "Soccer practice",
    date: onOrBefore(past, 2),
    start: "17:00",
    length: 90,
    who: ["riley", "alex"],
    location: "Riverside Park, field 3",
    rrule: "FREQ=WEEKLY;BYDAY=TU,TH",
  });
  const piano = await timed({
    calendar: "Kids",
    title: "Piano lesson",
    date: onOrBefore(past, 3),
    start: "16:00",
    length: 45,
    who: ["riley"],
    rrule: "FREQ=WEEKLY;BYDAY=WE",
  });
  await timed({
    calendar: "Alex",
    title: "Gym",
    date: onOrBefore(past, 1),
    start: "06:30",
    length: 60,
    who: ["alex"],
    rrule: `FREQ=WEEKLY;UNTIL=${untilUtc(day(21))};BYDAY=MO,WE,FR`,
  });
  await timed({
    calendar: "Family",
    title: "Date night",
    date: nthWeekday(past, 2, 6),
    start: "19:00",
    length: 180,
    who: ["alex", "sam"],
    rrule: "FREQ=MONTHLY;BYDAY=2SA",
  });
  await allDay({
    calendar: "Family",
    title: "Trash & recycling",
    date: onOrBefore(past, 7),
    days: 1,
    rrule: "FREQ=WEEKLY;BYDAY=SU",
  });
  await allDay({
    calendar: "Alex",
    title: "Payday",
    date: past.with({ day: 15 }),
    days: 1,
    who: ["alex"],
    rrule: "FREQ=MONTHLY;BYMONTHDAY=15",
  });
  await allDay({
    calendar: "Family",
    title: "Jordan's birthday 🎂",
    date: day(9).subtract({ years: 1 }),
    days: 1,
    who: ["jordan"],
    rrule: "FREQ=YEARLY",
  });

  // Recurrence exceptions in the coming fortnight: one moved, one cancelled.
  const movedSoccer = onOrBefore(day(9), 4);
  const movedStart = at(movedSoccer, "18:00");
  unwrap(
    await services.calendarEvents.updateOccurrence(
      admin.id,
      soccer.id,
      occurrenceKeySchema.parse(at(movedSoccer, "17:00").toString()),
      occurrenceInputSchema.parse({
        allDay: false,
        title: "Soccer practice (indoors)",
        location: "Riverside rec centre gym",
        startsAt: movedStart.toString(),
        endsAt: movedStart.add({ minutes: 90 }).toString(),
      }),
    ),
  );
  unwrap(
    await services.calendarEvents.cancelOccurrence(
      admin.id,
      piano.id,
      occurrenceKeySchema.parse(at(onOrBefore(day(13), 3), "16:00").toString()),
    ),
  );

  // A member who hides a shared calendar from their own view.
  unwrap(
    await services.userSettings.update(ids.sam, {
      hiddenCalendarIds: [calendarId("School")],
    }),
  );

  // Edge cases: multi-day, spanning today, past midnight, overlapping and another zone.
  await allDay({
    calendar: "Family",
    title: "Family vacation — lake house",
    date: day(12),
    days: 5,
    who: ["alex", "sam", "jordan", "riley"],
    location: "Lake Winnipesaukee",
  });
  await allDay({
    calendar: "Family",
    title: "Grandma visiting",
    date: day(-2),
    days: 4,
    who: ["alex", "sam", "riley"],
  });
  await timed({
    calendar: "Family",
    title: "Late movie night",
    date: day(2),
    start: "22:00",
    length: 150,
    who: ["sam", "jordan"],
  });
  for (const [calendar, title, who] of [
    ["Sam's work", "Design review", ["sam"]],
    ["Kids", "School pickup", ["alex"]],
    ["Family", "Furniture delivery window", []],
  ] as const)
    await timed({
      calendar,
      title,
      date: today,
      start: "10:00",
      length: 90,
      who: [...who],
    });
  await timed({
    calendar: "Sam's work",
    title: "Flight to London",
    date: day(18),
    start: "08:15",
    length: 420,
    who: ["sam"],
    location: "Heathrow Terminal 5",
    timezone: "Europe/London",
  });

  // Ordinary one-off events, between none and a busy four on each day.
  for (let offset = -40; offset <= 45; offset++) {
    const roll = rng.next();
    const count = roll < 0.3 ? 0 : roll < 0.7 ? 1 : roll < 0.92 ? 2 : 4;
    for (let index = 0; index < count; index++) {
      const event = rng.pick(oneOffEvents);
      const hour = 8 + Math.floor(rng.next() * 12);
      await timed({
        ...event,
        date: day(offset),
        start: `${String(hour).padStart(2, "0")}:${rng.next() < 0.5 ? "00" : "30"}`,
        length: rng.pick([30, 45, 60, 90, 120]),
      });
    }
  }

  // A read-only imported calendar; there is no import yet, so it is written directly.
  const holidays = await services.db.query<{ id: string }>(
    `INSERT INTO calendars (household_id, name, color, source, read_only)
     VALUES ($1, 'US holidays', '#64748b', 'external', true) RETURNING id`,
    [household.id],
  );
  for (const [month, dayOfMonth, title] of [
    [11, 26, "Thanksgiving"],
    [12, 24, "Christmas Eve"],
    [12, 25, "Christmas Day"],
    [12, 31, "New Year's Eve"],
    [1, 1, "New Year's Day"],
    [1, 19, "Martin Luther King Jr. Day"],
  ] as const) {
    let date = Temporal.PlainDate.from({
      year: today.year,
      month,
      day: dayOfMonth,
    });
    if (today.until(date).days < -60) date = date.add({ years: 1 });
    await services.db.query(
      `INSERT INTO events (id, calendar_id, title, all_day, start_date, end_date, timezone)
       VALUES (gen_random_uuid(), $1, $2, true, $3, $4, $5)`,
      [
        holidays.rows[0].id,
        title,
        date.toString(),
        date.add({ days: 1 }).toString(),
        timeZone,
      ],
    );
    eventCount++;
  }

  const travel = unwrap(
    await services.todos.createList(admin.id, { name: "Travel" }),
  );
  const homeUpkeep = unwrap(
    await services.todos.createList(admin.id, { name: "Home upkeep" }),
  );
  // To-dos: assigned, unassigned, long, and some completed today.
  const todoSpecs: [string, Person | null, boolean, string?][] = [
    ["Book flights for the holidays", "alex", false, travel.id],
    ["Renew passport", "sam", false, travel.id],
    ["Call the insurance company about the claim", "alex", false],
    ["Fix the squeaky hinge on the back door", "jordan", false, homeUpkeep.id],
    ["Return library books", "riley", false],
    [
      "Schedule annual physicals for everyone before the end of the year",
      null,
      false,
    ],
    ["Order birthday present for Jordan", "sam", false],
    ["Sign permission slip", "riley", false],
    ["Replace smoke detector batteries", null, false, homeUpkeep.id],
    ["Sort the donation pile in the garage", "jordan", false, homeUpkeep.id],
    ["Pay the water bill", "alex", true, homeUpkeep.id],
    ["Pick up dry cleaning", "sam", true],
    ["Practice spelling words", "riley", true],
    ["Email the landlord", null, false],
  ];
  // Days from today, at 5 pm: one overdue, one due today and two ahead.
  const dueInDays: Record<string, number> = {
    "Return library books": -1,
    "Call the insurance company about the claim": 0,
    "Renew passport": 3,
    "Book flights for the holidays": 14,
  };
  for (const [title, assignee, done, listId] of todoSpecs) {
    const days = dueInDays[title];
    const item = unwrap(
      await services.todos.create(admin.id, {
        title,
        listId,
        assigneeUserId: assignee ? ids[assignee] : null,
        dueAt:
          days === undefined
            ? null
            : today
                .add({ days })
                .toZonedDateTime({ timeZone, plainTime: "17:00" })
                .toInstant()
                .toString(),
      }),
    );
    if (done)
      unwrap(
        await services.todos.update(ids[assignee ?? "alex"], item.id, {
          completed: true,
        }),
      );
  }

  // Groceries: a big open list, a small one, an empty one and past trips.
  const weekly: [string, string | null, string][] = [
    ["Bananas", "6", "Produce"],
    ["Apples", "1 bag", "Produce"],
    ["Spinach", null, "Produce"],
    ["Avocados", "3", "Produce"],
    ["Onions", "2 lb", "Produce"],
    ["Milk", "1 gal", "Dairy"],
    ["Greek yogurt", "2", "Dairy"],
    ["Cheddar", null, "Dairy"],
    ["Eggs", "2 dozen", "Dairy"],
    ["Sourdough loaf", null, "Bakery"],
    ["Bagels", "6", "Bakery"],
    ["Chicken thighs", "2 lb", "Meat"],
    ["Ground beef", "1 lb", "Meat"],
    ["Pasta", "2 boxes", "Pantry"],
    ["Rice", null, "Pantry"],
    ["Peanut butter", null, "Pantry"],
    ["Coffee beans", "1 bag", "Pantry"],
    ["Frozen peas", null, "Frozen"],
    ["Ice cream", null, "Frozen"],
    ["Paper towels", "1 pack", "Household"],
    ["Dish soap", null, "Household"],
    ["Birthday candles", null, ""],
  ];
  async function groceryList(
    name: string,
    tag: string | null,
    items: [string, string | null, string][],
    checkedEvery: number,
  ) {
    const list = unwrap(
      await services.groceries.createList(admin.id, { name, tag }),
    );
    for (const [index, [itemName, quantity, category]] of items.entries()) {
      const item = unwrap(
        await services.groceries.createItem(admin.id, list.id, {
          name: itemName,
          quantity,
          category: category || null,
        }),
      );
      if (checkedEvery && index % checkedEvery === 0)
        unwrap(
          await services.groceries.updateItem(ids.sam, list.id, item.id, {
            checked: true,
          }),
        );
    }
    return list;
  }
  await groceryList("Weekly shop", "weekly", weekly, 3);
  await groceryList(
    "Hardware store",
    null,
    [
      ["Wood screws", "1 box", ""],
      ["Furnace filter 16x25", "2", ""],
      ["Light bulbs", "4", ""],
    ],
    0,
  );
  await groceryList("Party supplies", "party", [], 0);
  for (const [weeksAgo, name, tag] of [
    [1, "Weekly shop", "weekly"],
    [2, "Costco run", "costco"],
    [2, "Weekly shop", "weekly"],
    [3, "Farmers market", "market"],
    [4, "Weekly shop", "weekly"],
    [6, "Costco run", "costco"],
  ] as const) {
    const list = await groceryList(
      name,
      tag,
      weekly.slice(0, 8 + weeksAgo * 2),
      1,
    );
    unwrap(
      await services.groceries.updateList(admin.id, list.id, {
        completed: true,
      }),
    );
    await services.db.query(
      `UPDATE grocery_lists SET created_at = now() - make_interval(days => $2),
         completed_at = now() - make_interval(days => $2) WHERE id = $1`,
      [list.id, weeksAgo * 7],
    );
  }

  // Chores: each schedule and assignment, with history up to a cut-off.
  const choreSpecs: {
    title: string;
    points: number;
    schedule: "fixed" | "after_completion" | "once";
    rrule?: string;
    intervalDays?: number;
    startsOn: number;
    assignee?: Person;
    rotation?: Person[];
    /** History is resolved up to this many days before today. */
    caughtUpTo: number;
  }[] = [
    {
      title: "Dishes",
      points: 5,
      schedule: "fixed",
      rrule: "FREQ=DAILY",
      startsOn: -21,
      rotation: ["alex", "sam", "jordan"],
      caughtUpTo: 0,
    },
    {
      title: "Walk the dog",
      points: 3,
      schedule: "fixed",
      rrule: "FREQ=DAILY",
      startsOn: -14,
      rotation: ["jordan", "riley"],
      caughtUpTo: -1,
    },
    {
      title: "Take out bins",
      points: 5,
      schedule: "fixed",
      rrule: "FREQ=WEEKLY;BYDAY=TH",
      startsOn: -35,
      assignee: "jordan",
      caughtUpTo: 0,
    },
    {
      title: "Vacuum downstairs",
      points: 10,
      schedule: "fixed",
      rrule: "FREQ=WEEKLY;BYDAY=SA",
      startsOn: -35,
      caughtUpTo: -8,
    },
    {
      title: "Pack school lunches",
      points: 2,
      schedule: "fixed",
      rrule: "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR",
      startsOn: -14,
      rotation: ["alex", "sam"],
      caughtUpTo: 0,
    },
    {
      title: "Clean the bathroom",
      points: 15,
      schedule: "fixed",
      rrule: "FREQ=WEEKLY;BYDAY=SU",
      startsOn: -28,
      rotation: ["sam", "jordan", "alex"],
      caughtUpTo: 0,
    },
    {
      title: "Change the HVAC filter",
      points: 20,
      schedule: "fixed",
      rrule: "FREQ=MONTHLY;BYMONTHDAY=1",
      startsOn: -90,
      assignee: "alex",
      caughtUpTo: 0,
    },
    {
      title: "Water the plants",
      points: 2,
      schedule: "after_completion",
      intervalDays: 3,
      startsOn: -12,
      assignee: "riley",
      caughtUpTo: 0,
    },
    {
      title: "Mow the lawn",
      points: 15,
      schedule: "after_completion",
      intervalDays: 7,
      startsOn: -3,
      assignee: "jordan",
      caughtUpTo: -30,
    },
    {
      title: "Clean out the garage",
      points: 50,
      schedule: "once",
      startsOn: -5,
      caughtUpTo: -30,
    },
    {
      title: "Hang holiday lights",
      points: 25,
      schedule: "once",
      startsOn: 6,
      rotation: ["alex", "jordan"],
      caughtUpTo: 0,
    },
  ];
  for (const spec of choreSpecs) {
    const created = unwrap(
      await services.chores.create(
        admin.id,
        choreInputSchema.parse({
          title: spec.title,
          points: spec.points,
          schedule: spec.schedule,
          rrule: spec.rrule ?? null,
          intervalDays: spec.intervalDays ?? null,
          startsOn: day(spec.startsOn).toString(),
          assignment: spec.rotation ? "rotate" : "fixed",
          assigneeUserId: spec.assignee ? ids[spec.assignee] : null,
          rotationUserIds: members(spec.rotation),
        }),
      ),
    );
    const cutoff = day(spec.caughtUpTo);
    let next = created.next;
    for (let turn = 0; next && turn < 60; turn++) {
      if (
        Temporal.PlainDate.compare(
          Temporal.PlainDate.from(next.dueDate),
          cutoff,
        ) >= 0
      )
        break;
      const actor = next.assigneeUserId ?? admin.id;
      unwrap(
        turn % 6 === 5
          ? await services.chores.skip(actor, next.id)
          : await services.chores.complete(actor, next.id),
      );
      next =
        unwrap(await services.chores.list(admin.id)).find(
          (chore) => chore.id === created.id,
        )?.next ?? null;
    }
  }

  return {
    household: household.name,
    emails: (Object.keys(people) as Person[]).map(
      (person) => `${person}@${seedEmailDomain}`,
    ),
    events: eventCount,
    todos: todoSpecs.length,
    groceryLists: 9,
    chores: choreSpecs.length,
  };
}
