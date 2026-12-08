import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import { Temporal } from "../../utils/time";
import {
  buildRecurrence,
  describeRecurrence,
  emptyRecurrence,
  recurrenceDraftOf,
  RepeatEnd,
  RepeatOption,
  repeatLabel,
  weekOfMonth,
  type IRecurrenceDraft,
} from "./recurrence";

const zone = "America/New_York";
const date = (value: string) => Temporal.PlainDate.from(value);
// A Tuesday in the second week of December 2026.
const tuesday = date("2026-12-08");

function draft(overrides: Partial<IRecurrenceDraft>): IRecurrenceDraft {
  return { ...emptyRecurrence(tuesday), ...overrides };
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date("2026-12-08T17:00:00Z") });
});

afterEach(() => {
  jest.useRealTimers();
});

describe("weekOfMonth", () => {
  it.each([
    ["2026-12-01", 1],
    ["2026-12-07", 1],
    ["2026-12-08", 2],
    ["2026-12-28", 4],
    ["2026-12-29", -1],
    ["2026-12-31", -1],
  ])("puts %s in week %d", (value, week) => {
    expect(weekOfMonth(date(value))).toBe(week);
  });
});

describe("repeatLabel", () => {
  it("phrases monthly and yearly options against the start", () => {
    expect(repeatLabel(RepeatOption.MonthlyByDate, tuesday)).toBe(
      "Monthly on day 8",
    );
    expect(repeatLabel(RepeatOption.MonthlyByWeekday, tuesday)).toBe(
      "Monthly on the 2nd Tuesday",
    );
    expect(repeatLabel(RepeatOption.Yearly, tuesday)).toBe(
      "Yearly on December 8",
    );
  });

  it("calls a fifth weekday the last one", () => {
    expect(repeatLabel(RepeatOption.MonthlyByWeekday, date("2026-12-29"))).toBe(
      "Monthly on the last Tuesday",
    );
  });
});

describe("recurrenceDraftOf", () => {
  const read = (rrule: string | null, start = tuesday, allDay = false) =>
    recurrenceDraftOf(rrule, start, allDay, zone);

  it("returns an empty draft on the start's weekday without a rule", () => {
    expect(read(null)).toEqual({
      repeat: RepeatOption.None,
      interval: "1",
      weekdays: ["TU"],
      ends: RepeatEnd.Never,
      until: "",
      count: "10",
      customRule: null,
    });
  });

  it("reads simple frequencies and intervals, ignoring case", () => {
    expect(read("freq=daily;interval=2")).toMatchObject({
      repeat: RepeatOption.Daily,
      interval: "2",
    });
    expect(read("FREQ=YEARLY").repeat).toBe(RepeatOption.Yearly);
    expect(read("FREQ=MONTHLY").repeat).toBe(RepeatOption.MonthlyByDate);
  });

  it("reads the work week as weekdays only at interval 1", () => {
    expect(read("FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR").repeat).toBe(
      RepeatOption.Weekdays,
    );
    expect(read("FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TU,WE,TH,FR")).toMatchObject({
      repeat: RepeatOption.Weekly,
      interval: "2",
      weekdays: ["MO", "TU", "WE", "TH", "FR"],
    });
  });

  it("defaults a weekly rule without days to the start's weekday", () => {
    expect(read("FREQ=WEEKLY")).toMatchObject({
      repeat: RepeatOption.Weekly,
      weekdays: ["TU"],
    });
  });

  it("keeps a monthly day only when it matches the start", () => {
    expect(read("FREQ=MONTHLY;BYMONTHDAY=8").repeat).toBe(
      RepeatOption.MonthlyByDate,
    );
    expect(read("FREQ=MONTHLY;BYMONTHDAY=9")).toMatchObject({
      repeat: RepeatOption.Custom,
      customRule: "FREQ=MONTHLY;BYMONTHDAY=9",
    });
  });

  it("matches the nth weekday of the start, with or without a plus sign", () => {
    expect(read("FREQ=MONTHLY;BYDAY=2TU").repeat).toBe(
      RepeatOption.MonthlyByWeekday,
    );
    expect(read("FREQ=MONTHLY;BYDAY=+2TU").repeat).toBe(
      RepeatOption.MonthlyByWeekday,
    );
    expect(read("FREQ=MONTHLY;BYDAY=3TU").repeat).toBe(RepeatOption.Custom);
    expect(read("FREQ=MONTHLY;BYDAY=-1TU", date("2026-12-29")).repeat).toBe(
      RepeatOption.MonthlyByWeekday,
    );
  });

  it.each([
    "FREQ=HOURLY",
    "FREQ=DAILY;BYHOUR=9",
    "FREQ=WEEKLY;BYDAY=1MO",
    "FREQ=DAILY;BYDAY=MO",
  ])("keeps %s as a custom rule", (rrule) => {
    expect(read(rrule)).toMatchObject({
      repeat: RepeatOption.Custom,
      customRule: rrule,
    });
  });

  it("reads a count, preferring it over an end date", () => {
    expect(read("FREQ=DAILY;COUNT=5;UNTIL=20261231")).toMatchObject({
      ends: RepeatEnd.AfterCount,
      count: "5",
      until: "",
    });
  });

  it("reads an all-day end date as written", () => {
    expect(read("FREQ=DAILY;UNTIL=20261231", tuesday, true)).toMatchObject({
      ends: RepeatEnd.OnDate,
      until: "2026-12-31",
    });
  });

  it("reads a timed end instant as a date in the event's zone", () => {
    // 04:59:59Z is still the evening before in New York.
    expect(read("FREQ=DAILY;UNTIL=20261209T045959Z").until).toBe("2026-12-08");
    expect(read("FREQ=DAILY;UNTIL=20261209T050000Z").until).toBe("2026-12-09");
  });
});

describe("buildRecurrence", () => {
  const build = (value: IRecurrenceDraft, start = tuesday, allDay = false) =>
    buildRecurrence(value, start, allDay, zone);

  it("returns no rule for a one-off and keeps a custom rule as it is", () => {
    expect(build(draft({}))).toEqual([null, null]);
    expect(
      build(draft({ repeat: RepeatOption.Custom, customRule: "FREQ=HOURLY" })),
    ).toEqual(["FREQ=HOURLY", null]);
  });

  it.each(["0", "", "abc", "1.5", "-1", "1000"])(
    "rejects a repeat interval of %p",
    (interval) => {
      expect(build(draft({ repeat: RepeatOption.Daily, interval }))).toEqual([
        null,
        "Repeat every must be a whole number from 1.",
      ]);
    },
  );

  it("adds an interval only above 1", () => {
    expect(build(draft({ repeat: RepeatOption.Daily }))).toEqual([
      "FREQ=DAILY",
      null,
    ]);
    expect(
      build(draft({ repeat: RepeatOption.Yearly, interval: "3" })),
    ).toEqual(["FREQ=YEARLY;INTERVAL=3", null]);
  });

  it("builds the work week and ignores an interval for it", () => {
    expect(
      build(draft({ repeat: RepeatOption.Weekdays, interval: "2" })),
    ).toEqual(["FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR", null]);
  });

  it("rejects a weekday rule starting on a weekend", () => {
    expect(
      build(draft({ repeat: RepeatOption.Weekdays }), date("2026-12-12")),
    ).toEqual([null, "A weekday event must start on a weekday."]);
  });

  it("orders weekly days Monday first and requires the start day", () => {
    expect(
      build(
        draft({ repeat: RepeatOption.Weekly, weekdays: ["SU", "FR", "TU"] }),
      ),
    ).toEqual(["FREQ=WEEKLY;BYDAY=TU,FR,SU", null]);
    expect(
      build(draft({ repeat: RepeatOption.Weekly, weekdays: ["MO"] })),
    ).toEqual([null, "Include the start day in the days it repeats on."]);
  });

  it("uses the last weekday for a start in the fifth week", () => {
    expect(
      build(
        draft({ repeat: RepeatOption.MonthlyByWeekday }),
        date("2026-12-29"),
      ),
    ).toEqual(["FREQ=MONTHLY;BYDAY=-1TU", null]);
  });

  it("limits a count to 1 to 1000", () => {
    const after = (count: string) =>
      build(
        draft({
          repeat: RepeatOption.Daily,
          ends: RepeatEnd.AfterCount,
          count,
        }),
      );
    expect(after("1000")).toEqual(["FREQ=DAILY;COUNT=1000", null]);
    expect(after("1001")).toEqual([
      null,
      "Enter how many times it repeats, up to 1000.",
    ]);
    expect(after("0")[1]).not.toBeNull();
  });

  it("rejects a missing, invalid or earlier end date", () => {
    const onDate = (until: string) =>
      build(
        draft({ repeat: RepeatOption.Daily, ends: RepeatEnd.OnDate, until }),
      );
    const error = "The repeat end date must be on or after the start.";
    expect(onDate("")).toEqual([null, error]);
    expect(onDate("2026-02-30")).toEqual([null, error]);
    expect(onDate("2026-12-07")).toEqual([null, error]);
    expect(onDate("2026-12-08")[1]).toBeNull();
  });

  it("writes an all-day end date as a date", () => {
    expect(
      build(
        draft({
          repeat: RepeatOption.Daily,
          ends: RepeatEnd.OnDate,
          until: "2027-01-31",
        }),
        tuesday,
        true,
      ),
    ).toEqual(["FREQ=DAILY;UNTIL=20270131", null]);
  });

  it.each([
    // Daylight time starts on 8 March: the next midnight is at UTC-4.
    ["2026-03-08", "20260309T035959Z"],
    // Standard time returns on 1 November: the next midnight is at UTC-5.
    ["2026-11-01", "20261102T045959Z"],
    ["2026-12-31", "20270101T045959Z"],
  ])(
    "ends a timed rule on %s at that day's last second in the zone",
    (until, expected) => {
      const start = date("2026-03-01");
      const value = draft({
        repeat: RepeatOption.Daily,
        ends: RepeatEnd.OnDate,
        until,
      });
      const [rrule] = build(value, start);
      expect(rrule).toBe(`FREQ=DAILY;UNTIL=${expected}`);
      expect(recurrenceDraftOf(rrule, start, false, zone).until).toBe(until);
    },
  );

  it("round-trips each option through a rule", () => {
    const options = [
      draft({ repeat: RepeatOption.Daily, interval: "2" }),
      draft({ repeat: RepeatOption.Weekdays }),
      draft({ repeat: RepeatOption.Weekly, weekdays: ["TU", "TH"] }),
      draft({ repeat: RepeatOption.MonthlyByDate }),
      draft({ repeat: RepeatOption.MonthlyByWeekday }),
      draft({
        repeat: RepeatOption.Yearly,
        ends: RepeatEnd.AfterCount,
        count: "3",
      }),
    ];
    for (const value of options) {
      const [rrule] = build(value);
      expect(recurrenceDraftOf(rrule, tuesday, false, zone)).toEqual(value);
    }
  });
});

describe("describeRecurrence", () => {
  it.each([
    ["FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR", "Every weekday"],
    [
      "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TU,WE,TH,FR",
      "Every 2 weeks on Mon, Tue, Wed, Thu, Fri",
    ],
    [
      "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;COUNT=10",
      "Every 2 weeks on Mon, Wed, 10 times",
    ],
    ["FREQ=MONTHLY;BYDAY=2TU", "Monthly on the 2nd Tuesday"],
    ["FREQ=MONTHLY;BYDAY=-1FR", "Monthly on the last Friday"],
    ["FREQ=MONTHLY;BYDAY=5SA", "Monthly on the 5th Saturday"],
    ["FREQ=DAILY;UNTIL=20261231", "Daily, until Dec 31"],
    ["FREQ=DAILY;UNTIL=20270105", "Daily, until Jan 5, 2027"],
    ["FREQ=YEARLY;INTERVAL=2", "Every 2 years"],
    ["FREQ=SECONDLY", "Repeats"],
  ])("describes %s", (rrule, text) => {
    expect(describeRecurrence(rrule)).toBe(text);
  });
});
