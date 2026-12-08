import { describe, expect, it } from "@jest/globals";
import {
  ChoreAssignment,
  ChoreOccurrenceStatus,
  ChoreSchedule,
  type IChore,
} from "../../models";
import { Temporal } from "../../utils/time";
import { RepeatEnd, RepeatOption } from "../calendar";
import {
  choreDraftOf,
  choreInput,
  newChoreDraft,
  type IChoreDraft,
} from "./choreDraft";

// A Monday.
const monday = Temporal.PlainDate.from("2026-12-07");

const draft = (fields: Partial<IChoreDraft> = {}): IChoreDraft => ({
  ...newChoreDraft(monday),
  title: "Dishes",
  ...fields,
});

const chore = (fields: Partial<IChore> = {}): IChore => ({
  id: "chore-1",
  title: "Dishes",
  points: 3,
  schedule: ChoreSchedule.Fixed,
  rrule: "FREQ=WEEKLY;BYDAY=MO,TH",
  intervalDays: null,
  startsOn: "2026-12-07",
  assignment: ChoreAssignment.Fixed,
  assigneeUserId: "alex",
  rotationUserIds: [],
  createdBy: "alex",
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  next: {
    id: "occ-1",
    choreId: "chore-1",
    assigneeUserId: "alex",
    dueDate: "2026-12-10",
    status: ChoreOccurrenceStatus.Open,
    resolvedAt: null,
    resolvedBy: null,
    createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
  },
  ...fields,
});

describe("newChoreDraft", () => {
  it("starts a weekly chore on today's weekday for anyone", () => {
    expect(newChoreDraft(monday)).toMatchObject({
      repeat: RepeatOption.Weekly,
      weekdays: ["MO"],
      title: "",
      points: "0",
      schedule: ChoreSchedule.Fixed,
      intervalDays: "7",
      startsOn: "2026-12-07",
      assignment: ChoreAssignment.Fixed,
      assigneeUserId: null,
      rotationUserIds: [],
    });
  });
});

describe("choreDraftOf", () => {
  it("reads a fixed chore's rule and fields back as strings", () => {
    expect(choreDraftOf(chore(), "UTC")).toMatchObject({
      repeat: RepeatOption.Weekly,
      weekdays: ["MO", "TH"],
      title: "Dishes",
      points: "3",
      schedule: ChoreSchedule.Fixed,
      intervalDays: "7",
      startsOn: "2026-12-07",
      assigneeUserId: "alex",
    });
  });

  it("offers weekly when the chore has no rule, keeping its interval", () => {
    expect(
      choreDraftOf(
        chore({
          schedule: ChoreSchedule.AfterCompletion,
          rrule: null,
          intervalDays: 3,
        }),
        "UTC",
      ),
    ).toMatchObject({
      repeat: RepeatOption.Weekly,
      schedule: ChoreSchedule.AfterCompletion,
      intervalDays: "3",
    });
  });

  it("round-trips through choreInput", () => {
    const [input, error] = choreInput(choreDraftOf(chore(), "UTC"));

    expect(error).toBeNull();
    expect(input).toMatchObject({
      rrule: "FREQ=WEEKLY;BYDAY=MO,TH",
      startsOn: "2026-12-07",
      points: 3,
    });
  });
});

describe("choreInput", () => {
  it.each([
    ["a blank title", { title: "   " }, "Enter a name for the chore."],
    [
      "text points",
      { points: "abc" },
      "Points must be a whole number up to 1000.",
    ],
    [
      "negative points",
      { points: "-1" },
      "Points must be a whole number up to 1000.",
    ],
    [
      "fractional points",
      { points: "1.5" },
      "Points must be a whole number up to 1000.",
    ],
    [
      "too many points",
      { points: "1001" },
      "Points must be a whole number up to 1000.",
    ],
    ["no start date", { startsOn: "" }, "Choose a start date."],
    [
      "an impossible start date",
      { startsOn: "2026-02-30" },
      "Choose a start date.",
    ],
    [
      "a weekly rule without days",
      { weekdays: [] },
      "Choose at least one day.",
    ],
    [
      "a bad repeat interval",
      { interval: "0" },
      "Repeat every must be a whole number from 1.",
    ],
    [
      "a fixed chore that does not repeat",
      { repeat: RepeatOption.None },
      "Choose how often it repeats.",
    ],
    [
      "a rotation with nobody in it",
      { assignment: ChoreAssignment.Rotate, rotationUserIds: [] },
      "Choose who takes turns.",
    ],
  ] as const)("rejects %s", (_, fields, message) => {
    expect(choreInput(draft(fields as Partial<IChoreDraft>))).toEqual([
      null,
      message,
    ]);
  });

  it.each(["0", "366", "2.5", "x"])(
    "rejects %s days between completions",
    (intervalDays) => {
      expect(
        choreInput(
          draft({ schedule: ChoreSchedule.AfterCompletion, intervalDays }),
        ),
      ).toEqual([null, "Days between must be a whole number from 1 to 365."]);
    },
  );

  it("accepts the point bounds and trims the title", () => {
    expect(
      choreInput(draft({ title: "  Bins ", points: "0" }))[0],
    ).toMatchObject({ title: "Bins", points: 0 });
    expect(choreInput(draft({ points: "1000" }))[0]?.points).toBe(1000);
  });

  it("builds a weekly rule from the first chosen day on or after the start", () => {
    const [input, error] = choreInput(draft({ weekdays: ["WE", "FR"] }));

    expect(error).toBeNull();
    expect(input).toEqual({
      title: "Dishes",
      points: 0,
      schedule: ChoreSchedule.Fixed,
      rrule: "FREQ=WEEKLY;BYDAY=WE,FR",
      intervalDays: null,
      startsOn: "2026-12-07",
      assignment: ChoreAssignment.Fixed,
      assigneeUserId: null,
      rotationUserIds: [],
    });
  });

  it("lets a weekday chore start on a weekend", () => {
    const [input, error] = choreInput(
      draft({ repeat: RepeatOption.Weekdays, startsOn: "2026-12-12" }),
    );

    expect(error).toBeNull();
    expect(input?.rrule).toBe("FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR");
    expect(input?.startsOn).toBe("2026-12-12");
  });

  it("passes an end-date error through", () => {
    expect(
      choreInput(
        draft({
          repeat: RepeatOption.Daily,
          ends: RepeatEnd.OnDate,
          until: "2026-12-01",
        }),
      ),
    ).toEqual([null, "The repeat end date must be on or after the start."]);
  });

  it("keeps a custom rule as it is", () => {
    expect(
      choreInput(
        draft({
          repeat: RepeatOption.Custom,
          customRule: "FREQ=WEEKLY;BYSETPOS=1",
        }),
      )[0]?.rrule,
    ).toBe("FREQ=WEEKLY;BYSETPOS=1");
  });

  it("saves days between for an after-completion chore and no rule", () => {
    const [input] = choreInput(
      draft({
        schedule: ChoreSchedule.AfterCompletion,
        intervalDays: "14",
        weekdays: [],
      }),
    );

    expect(input).toMatchObject({ rrule: null, intervalDays: 14 });
  });

  it("saves neither rule nor interval for a one-off", () => {
    const [input] = choreInput(
      draft({ schedule: ChoreSchedule.Once, repeat: RepeatOption.None }),
    );

    expect(input).toMatchObject({ rrule: null, intervalDays: null });
  });

  it("drops the single assignee for a rotation", () => {
    const [input] = choreInput(
      draft({
        assignment: ChoreAssignment.Rotate,
        assigneeUserId: "alex",
        rotationUserIds: ["sam", "alex"],
      }),
    );

    expect(input).toMatchObject({
      assigneeUserId: null,
      rotationUserIds: ["sam", "alex"],
    });
  });

  it("drops the rotation for a fixed assignee", () => {
    const [input] = choreInput(
      draft({ assigneeUserId: "alex", rotationUserIds: ["sam"] }),
    );

    expect(input).toMatchObject({
      assigneeUserId: "alex",
      rotationUserIds: [],
    });
  });
});
