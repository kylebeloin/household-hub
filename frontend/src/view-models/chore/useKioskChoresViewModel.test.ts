import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { renderHook } from "@testing-library/react";
import { createElement, type Context, type ReactNode } from "react";
import type { DueChoresStore } from "../../contexts/chore";
import {
  DueChoresContext,
  DueChoresStoreContext,
} from "../../contexts/chore/ChoreContext";
import { CurrentHouseholdContext } from "../../contexts/household";
import {
  ChoreOccurrenceStatus,
  type IDueChore,
  type IHouseholdMember,
} from "../../models";
import type { IHouseholdData } from "../../services/household";
import { Temporal } from "../../utils/time";
import { useKioskChoresViewModel } from "./useKioskChoresViewModel";

const member = (id: string): IHouseholdMember => ({
  id,
  email: `${id}@household.test`,
  displayName: id,
  role: "member",
  settings: {
    color: null,
    avatarUrl: null,
    timezone: null,
    hiddenCalendarIds: [],
  },
});

const household: IHouseholdData = {
  id: "home",
  name: "Home",
  timezone: "Pacific/Auckland",
  ownerUserId: "alex",
  members: [member("alex"), member("sam")],
};

const dueChore = (
  id: string,
  assigneeUserId: string | null,
  dueDate: string,
): IDueChore => ({
  id,
  choreId: `chore-${id}`,
  assigneeUserId,
  dueDate,
  status: ChoreOccurrenceStatus.Open,
  resolvedAt: null,
  resolvedBy: null,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  title: id,
  points: 1,
});

const due = [
  dueChore("alex-today", "alex", "2026-12-08"),
  dueChore("anyone-overdue", null, "2026-12-06"),
  dueChore("sam-today", "sam", "2026-12-08"),
  dueChore("former-today", "gone", "2026-12-08"),
  dueChore("sam-overdue", "sam", "2026-12-07"),
];

function provide<T>(context: Context<T | null>, value: Partial<T>) {
  return (children: ReactNode) =>
    createElement(context.Provider, { value: value as T }, children);
}

const store: Partial<DueChoresStore> = { isRefreshing: false };

function render(personId: string | null) {
  const layers = [
    provide(CurrentHouseholdContext, household),
    provide(DueChoresContext, { value: due }),
    provide(DueChoresStoreContext, store),
  ];
  const wrapper = ({ children }: { children: ReactNode }) =>
    layers.reduceRight<ReactNode>((inner, layer) => layer(inner), children);
  return renderHook(() => useKioskChoresViewModel(personId), { wrapper });
}

beforeEach(() => {
  jest
    .spyOn(Temporal.Now, "plainDateISO")
    .mockReturnValue(Temporal.PlainDate.from("2026-12-08"));
});

describe("useKioskChoresViewModel", () => {
  it("shows everything, overdue first and otherwise in order", () => {
    const { result } = render(null);

    expect(result.current.items.map((row) => row.id)).toEqual([
      "anyone-overdue",
      "sam-overdue",
      "alex-today",
      "sam-today",
      "former-today",
    ]);
    expect(result.current.commands).toBe(store);
    expect(Temporal.Now.plainDateISO).toHaveBeenCalledWith("Pacific/Auckland");
  });

  it("narrows to one member's chores and anyone's", () => {
    const { result } = render("sam");

    expect(result.current.items.map((row) => row.id)).toEqual([
      "anyone-overdue",
      "sam-overdue",
      "sam-today",
      "former-today",
    ]);
  });
});
