import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import {
  ChoreAssignment,
  ChoreOccurrenceStatus,
  ChoreSchedule,
  type IChore,
  type IChoreOccurrence,
  type IDueChore,
  type IHouseholdMember,
} from "../../models";
import { Temporal } from "../../utils/time";
import { formatShortDate } from "../calendar";
import {
  describeAssignment,
  describeNext,
  describeSchedule,
  dueChoreRows,
  memberOf,
  namesOf,
} from "./choreDescriptions";

const today = Temporal.PlainDate.from("2026-12-08");

const member = (id: string, displayName: string): IHouseholdMember => ({
  id,
  email: `${id}@household.test`,
  displayName,
  role: "member",
  settings: {
    color: null,
    avatarUrl: null,
    timezone: null,
    hiddenCalendarIds: [],
  },
});

const alex = member("alex", "Alex");
const sam = member("sam", "Sam");
const members = [alex, sam];

const occurrence = (
  fields: Partial<IChoreOccurrence> = {},
): IChoreOccurrence => ({
  id: "occ-1",
  choreId: "chore-1",
  assigneeUserId: null,
  dueDate: "2026-12-08",
  status: ChoreOccurrenceStatus.Open,
  resolvedAt: null,
  resolvedBy: null,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  ...fields,
});

const dueChore = (fields: Partial<IDueChore> = {}): IDueChore => ({
  ...occurrence(),
  title: "Dishes",
  points: 2,
  ...fields,
});

const chore = (fields: Partial<IChore> = {}): IChore => ({
  id: "chore-1",
  title: "Dishes",
  points: 2,
  schedule: ChoreSchedule.Fixed,
  rrule: "FREQ=DAILY",
  intervalDays: null,
  startsOn: "2026-12-01",
  assignment: ChoreAssignment.Fixed,
  assigneeUserId: null,
  rotationUserIds: [],
  createdBy: "alex",
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  next: null,
  ...fields,
});

beforeEach(() => {
  // formatShortDate adds the year only outside the current one.
  jest.spyOn(Temporal.Now, "plainDateISO").mockReturnValue(today);
});

describe("memberOf", () => {
  it("finds the member with the id", () => {
    expect(memberOf(members, "sam")).toBe(sam);
  });

  it("is null for nobody or a former member", () => {
    expect(memberOf(members, null)).toBeNull();
    expect(memberOf(members, "gone")).toBeNull();
  });
});

describe("dueChoreRows", () => {
  it("labels a chore due today", () => {
    const [row] = dueChoreRows(
      [dueChore({ id: "o1", assigneeUserId: "alex", points: 5 })],
      members,
      today,
    );

    expect(row).toEqual({
      id: "o1",
      title: "Dishes",
      assignee: alex,
      assigneeName: "Alex",
      dueLabel: "Today",
      isOverdue: false,
      points: 5,
    });
  });

  it("labels a chore due yesterday as overdue with its date", () => {
    const [row] = dueChoreRows(
      [dueChore({ dueDate: "2026-12-07" })],
      members,
      today,
    );

    expect(row.isOverdue).toBe(true);
    expect(row.dueLabel).toBe(
      `Overdue · ${formatShortDate(Temporal.PlainDate.from("2026-12-07"))}`,
    );
  });

  it("names an unassigned chore or a former member's as anyone", () => {
    const rows = dueChoreRows(
      [
        dueChore({ assigneeUserId: null }),
        dueChore({ assigneeUserId: "gone" }),
      ],
      members,
      today,
    );

    expect(rows.map((row) => [row.assignee, row.assigneeName])).toEqual([
      [null, "Anyone"],
      [null, "Anyone"],
    ]);
  });
});

describe("describeSchedule", () => {
  it("describes a fixed rule", () => {
    expect(describeSchedule(chore({ rrule: "FREQ=WEEKLY;BYDAY=MO,WE" }))).toBe(
      "Weekly on Mon, Wed",
    );
  });

  it("falls back when a fixed chore has no rule", () => {
    expect(describeSchedule(chore({ rrule: null }))).toBe("Repeats");
  });

  it("describes days after completion, singular and plural", () => {
    const after = (intervalDays: number) =>
      chore({
        schedule: ChoreSchedule.AfterCompletion,
        rrule: null,
        intervalDays,
      });

    expect(describeSchedule(after(1))).toBe("Every day after it's done");
    expect(describeSchedule(after(3))).toBe("3 days after it's done");
  });

  it("describes a one-off by its start date", () => {
    expect(
      describeSchedule(
        chore({
          schedule: ChoreSchedule.Once,
          rrule: null,
          startsOn: "2026-12-24",
        }),
      ),
    ).toBe(
      `Once, on ${formatShortDate(Temporal.PlainDate.from("2026-12-24"))}`,
    );
  });
});

describe("describeAssignment", () => {
  const names = namesOf(members);

  it("names the one person, or anyone", () => {
    expect(describeAssignment(chore({ assigneeUserId: "sam" }), names)).toBe(
      "Sam",
    );
    expect(describeAssignment(chore({ assigneeUserId: null }), names)).toBe(
      "Anyone",
    );
  });

  it("lists a rotation in order with whose turn is next", () => {
    expect(
      describeAssignment(
        chore({
          assignment: ChoreAssignment.Rotate,
          rotationUserIds: ["sam", "alex", "gone"],
          next: occurrence({ assigneeUserId: "alex" }),
        }),
        names,
      ),
    ).toBe("Takes turns: Sam, Alex, Anyone; next Alex");
  });

  it("omits the next turn when nothing is open", () => {
    expect(
      describeAssignment(
        chore({
          assignment: ChoreAssignment.Rotate,
          rotationUserIds: ["alex", "sam"],
        }),
        names,
      ),
    ).toBe("Takes turns: Alex, Sam");
  });
});

describe("describeNext", () => {
  const dueOn = (dueDate: string) => chore({ next: occurrence({ dueDate }) });

  it("is finished without an open occurrence", () => {
    expect(describeNext(chore({ next: null }), today)).toBe("Finished");
  });

  it("says today and tomorrow in words", () => {
    expect(describeNext(dueOn("2026-12-08"), today)).toBe("Next today");
    expect(describeNext(dueOn("2026-12-09"), today)).toBe("Next tomorrow");
  });

  it("gives a later date", () => {
    expect(describeNext(dueOn("2026-12-10"), today)).toBe(
      `Next ${formatShortDate(Temporal.PlainDate.from("2026-12-10"))}`,
    );
  });

  it("counts days across a month end", () => {
    expect(
      describeNext(dueOn("2027-01-01"), Temporal.PlainDate.from("2026-12-31")),
    ).toBe("Next tomorrow");
  });

  it("flags an overdue occurrence", () => {
    expect(describeNext(dueOn("2026-11-30"), today)).toBe(
      `Overdue · ${formatShortDate(Temporal.PlainDate.from("2026-11-30"))}`,
    );
  });
});
