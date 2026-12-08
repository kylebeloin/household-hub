import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { createElement, type Context, type ReactNode } from "react";
import type { ChoreOverviewStore } from "../../contexts/chore";
import {
  ChoreOverviewContext,
  ChoreOverviewStoreContext,
} from "../../contexts/chore/ChoreContext";
import { CurrentHouseholdContext } from "../../contexts/household";
import {
  ChoreAssignment,
  ChoreOccurrenceStatus,
  ChoreSchedule,
  type IChore,
  type IChoreOccurrence,
  type IDueChore,
  type IHouseholdMember,
} from "../../models";
import { StaleContextError } from "../../services/errors";
import type { IHouseholdData } from "../../services/household";
import { Temporal } from "../../utils/time";
import { RepeatOption } from "../calendar";
import { useChoresViewModel } from "./useChoresViewModel";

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

const household: IHouseholdData = {
  id: "home",
  name: "Home",
  timezone: "America/New_York",
  ownerUserId: "alex",
  members: [alex, sam],
};

const occurrence = (fields: Partial<IChoreOccurrence>): IChoreOccurrence => ({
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

const chore = (fields: Partial<IChore> = {}): IChore => ({
  id: "chore-1",
  title: "Dishes",
  points: 2,
  schedule: ChoreSchedule.Fixed,
  rrule: "FREQ=DAILY",
  intervalDays: null,
  startsOn: "2026-12-01",
  assignment: ChoreAssignment.Fixed,
  assigneeUserId: "sam",
  rotationUserIds: [],
  createdBy: "alex",
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  next: occurrence({ assigneeUserId: "sam", dueDate: "2026-12-09" }),
  ...fields,
});

const due: IDueChore = {
  ...occurrence({ id: "due-1", assigneeUserId: "alex" }),
  title: "Bins",
  points: 1,
};

function storeOf(fields: Partial<ChoreOverviewStore> = {}) {
  return {
    isRefreshing: false,
    create: jest.fn(async () => {}),
    update: jest.fn(async () => {}),
    archive: jest.fn(async () => {}),
    ...fields,
  };
}

function provide<T>(context: Context<T | null>, value: Partial<T>) {
  return (children: ReactNode) =>
    createElement(context.Provider, { value: value as T }, children);
}

function render(
  chores: IChore[],
  store: Partial<ChoreOverviewStore> = storeOf(),
) {
  const layers = [
    provide(CurrentHouseholdContext, household),
    provide(ChoreOverviewContext, { value: { chores, due: [due] } }),
    provide(ChoreOverviewStoreContext, store),
  ];
  const wrapper = ({ children }: { children: ReactNode }) =>
    layers.reduceRight<ReactNode>((inner, layer) => layer(inner), children);
  return renderHook(() => useChoresViewModel(), { wrapper });
}

beforeEach(() => {
  jest.spyOn(Temporal.Now, "plainDateISO").mockReturnValue(today);
});

describe("useChoresViewModel", () => {
  it("lists what is due in the household's today", () => {
    const { result } = render([]);

    expect(Temporal.Now.plainDateISO).toHaveBeenCalledWith("America/New_York");
    expect(result.current.due).toEqual([
      expect.objectContaining({
        id: "due-1",
        title: "Bins",
        assignee: alex,
        dueLabel: "Today",
      }),
    ]);
    expect(result.current.members).toBe(household.members);
  });

  it("describes a chore for one person", () => {
    const { result } = render([chore()]);

    expect(result.current.chores[0]).toMatchObject({
      schedule: "Daily",
      turns: [],
      assignee: sam,
      assignment: "Sam",
      next: "Next tomorrow",
    });
  });

  it("shows whose turn is next in a rotation, skipping former members", () => {
    const { result } = render([
      chore({
        assignment: ChoreAssignment.Rotate,
        assigneeUserId: null,
        rotationUserIds: ["alex", "gone", "sam"],
        next: occurrence({ assigneeUserId: "alex", dueDate: "2026-12-08" }),
      }),
    ]);

    expect(result.current.chores[0]).toMatchObject({
      turns: [alex, sam],
      assignee: alex,
      next: "Next today",
    });
  });

  it("falls back to the chore's assignee when nothing is open", () => {
    const { result } = render([chore({ next: null })]);

    expect(result.current.chores[0]).toMatchObject({
      assignee: sam,
      next: "Finished",
    });
  });

  it("is disabled while the store refreshes", () => {
    const { result } = render([], storeOf({ isRefreshing: true }));

    expect(result.current.disabled).toBe(true);
  });

  it("starts a new draft today and edits in the household's zone", () => {
    const { result } = render([]);

    expect(result.current.newDraft().startsOn).toBe("2026-12-08");
    expect(result.current.draftOf(chore()).title).toBe("Dishes");
  });

  it("offers custom only to a draft that already has a custom rule", () => {
    const { result } = render([]);
    const draft = result.current.newDraft();

    const weekly = result.current.repeatChoices(draft).map((c) => c.value);
    const custom = result.current
      .repeatChoices({ ...draft, repeat: RepeatOption.Custom })
      .map((c) => c.value);

    expect(weekly).not.toContain(RepeatOption.Custom);
    expect(weekly).not.toContain(RepeatOption.None);
    expect(custom).toEqual([...weekly, RepeatOption.Custom]);
  });

  it("phrases repeat choices against the draft's start, or today when it is invalid", () => {
    const { result } = render([]);
    const draft = result.current.newDraft();
    const label = (startsOn: string) =>
      result.current
        .repeatChoices({ ...draft, startsOn })
        .find((choice) => choice.value === RepeatOption.MonthlyByDate)?.label;

    expect(label("2026-12-15")).toBe("Monthly on day 15");
    expect(label("not a date")).toBe("Monthly on day 8");
  });

  it("returns a validation message without saving", async () => {
    const store = storeOf();
    const { result } = render([], store);

    await expect(
      result.current.save(result.current.newDraft(), null),
    ).resolves.toBe("Enter a name for the chore.");
    expect(store.create).not.toHaveBeenCalled();
  });

  it("creates a new chore and updates an existing one", async () => {
    const store = storeOf();
    const { result } = render([], store);
    const draft = { ...result.current.newDraft(), title: "Bins" };

    await expect(result.current.save(draft, null)).resolves.toBeNull();
    await expect(result.current.save(draft, "chore-1")).resolves.toBeNull();

    expect(store.create).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Bins" }),
    );
    expect(store.update).toHaveBeenCalledWith(
      "chore-1",
      expect.objectContaining({ title: "Bins" }),
    );
  });

  it("rethrows a failed save for the form", async () => {
    const error = new Error("500");
    const { result } = render(
      [],
      storeOf({ create: () => Promise.reject(error) }),
    );

    await expect(
      result.current.save({ ...result.current.newDraft(), title: "x" }, null),
    ).rejects.toBe(error);
  });

  it("archives a chore", async () => {
    const store = storeOf();
    const { result } = render([], store);

    await act(async () => {
      await expect(result.current.archive("chore-1")).resolves.toBeNull();
    });
    expect(store.archive).toHaveBeenCalledWith("chore-1");
  });

  it("resolves a failed archive to a message", async () => {
    const { result } = render(
      [],
      storeOf({ archive: () => Promise.reject(new Error("500")) }),
    );

    await act(async () => {
      await expect(result.current.archive("chore-1")).resolves.toBe(
        "We couldn't remove this chore. Please try again.",
      );
    });
  });

  it("explains a stale household and can archive again", async () => {
    const archive = jest
      .fn<ChoreOverviewStore["archive"]>(async () => {})
      .mockRejectedValueOnce(new StaleContextError("changed"));
    const { result } = render([], storeOf({ archive }));

    await act(async () => {
      await expect(result.current.archive("chore-1")).resolves.toBe(
        "Your household changed, so this chore was not removed.",
      );
    });
    await act(async () => {
      await expect(result.current.archive("chore-1")).resolves.toBeNull();
    });
    expect(archive).toHaveBeenCalledTimes(2);
  });
});
