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
  CalendarView,
  layoutFor,
  parseView,
  startOfWeek,
} from "./calendarLayout";

const date = (value: string) => Temporal.PlainDate.from(value);
const today = date("2026-12-08");

beforeEach(() => {
  jest.useFakeTimers({ now: new Date("2026-12-08T17:00:00Z") });
});

afterEach(() => {
  jest.useRealTimers();
});

describe("parseView", () => {
  it("accepts each view", () => {
    for (const view of Object.values(CalendarView))
      expect(parseView(view)).toBe(view);
  });

  it.each([null, "", "year", "Month"])(
    "falls back to the agenda for %p",
    (value) => {
      expect(parseView(value)).toBe(CalendarView.Agenda);
    },
  );
});

describe("startOfWeek", () => {
  it.each([
    ["2026-12-06", "2026-12-06"],
    ["2026-12-08", "2026-12-06"],
    ["2026-12-12", "2026-12-06"],
    ["2027-01-01", "2026-12-27"],
  ])("starts the week of %s on Sunday %s", (value, sunday) => {
    expect(startOfWeek(date(value)).toString()).toBe(sunday);
  });
});

describe("layoutFor", () => {
  describe("month", () => {
    it.each([
      ["2026-02-28", 28],
      ["2026-12-08", 35],
      ["2026-05-31", 42],
    ] as const)("fits compact %s into %i days", (anchor, days) => {
      const layout = layoutFor(CalendarView.Month, date(anchor), today, true);
      expect(layout.days).toBe(days);
      expect(layout.newEventDate.toString()).toBe(anchor);
    });

    it("shows six weeks from the Sunday before the 1st", () => {
      const layout = layoutFor(CalendarView.Month, date("2026-12-20"), today);
      expect(layout).toMatchObject({
        days: 42,
        label: "December",
        stepLabel: "month",
        containsToday: true,
        month: "2026-12",
      });
      expect(layout.start.toString()).toBe("2026-11-29");
      expect(layout.previous.toString()).toBe("2026-11-01");
      expect(layout.next.toString()).toBe("2027-01-01");
      expect(layout.newEventDate.toString()).toBe("2026-12-08");
    });

    it("names the year of another year's month and starts new events on the 1st", () => {
      const layout = layoutFor(CalendarView.Month, date("2027-01-31"), today);
      expect(layout.label).toBe("January 2027");
      expect(layout.start.toString()).toBe("2026-12-27");
      expect(layout.previous.toString()).toBe("2026-12-01");
      expect(layout.containsToday).toBe(false);
      expect(layout.newEventDate.toString()).toBe("2027-01-01");
      expect(layout.month).toBe("2027-01");
    });

    it("does not count the same month of another year as containing today", () => {
      expect(
        layoutFor(CalendarView.Month, date("2025-12-08"), today).containsToday,
      ).toBe(false);
    });
  });

  describe("week", () => {
    it("shows Sunday to Saturday around the anchor", () => {
      const layout = layoutFor(CalendarView.Week, date("2026-12-10"), today);
      expect(layout.start.toString()).toBe("2026-12-06");
      expect(layout.days).toBe(7);
      expect(layout.label).toMatch(/^Dec 6\s–\s12$/);
      expect(layout.stepLabel).toBe("week");
      expect(layout.previous.toString()).toBe("2026-11-29");
      expect(layout.next.toString()).toBe("2026-12-13");
      expect(layout.containsToday).toBe(true);
      expect(layout.newEventDate.toString()).toBe("2026-12-08");
      expect(layout.month).toBeNull();
    });

    it("labels a week across the new year with both years", () => {
      const layout = layoutFor(CalendarView.Week, date("2027-01-01"), today);
      expect(layout.label).toMatch(/^Dec 27, 2026\s–\sJan 2, 2027$/);
      expect(layout.containsToday).toBe(false);
      expect(layout.newEventDate.toString()).toBe("2026-12-27");
    });

    it("shows three days from the anchor when compact", () => {
      const layout = layoutFor(
        CalendarView.Week,
        date("2026-12-07"),
        today,
        true,
      );
      expect(layout.start.toString()).toBe("2026-12-07");
      expect(layout.days).toBe(3);
      expect(layout.stepLabel).toBe("3 days");
      expect(layout.previous.toString()).toBe("2026-12-04");
      expect(layout.next.toString()).toBe("2026-12-10");
      expect(layout.containsToday).toBe(true);
    });

    it("counts today on the last compact day but not after it", () => {
      expect(
        layoutFor(CalendarView.Week, date("2026-12-06"), today, true)
          .containsToday,
      ).toBe(true);
      expect(
        layoutFor(CalendarView.Week, date("2026-12-05"), today, true)
          .containsToday,
      ).toBe(false);
    });
  });

  describe("day", () => {
    it("shows one day, named in full", () => {
      const layout = layoutFor(CalendarView.Day, today, today);
      expect(layout).toMatchObject({
        days: 1,
        label: "Tuesday, December 8",
        stepLabel: "day",
        containsToday: true,
      });
      expect(layout.previous.toString()).toBe("2026-12-07");
      expect(layout.next.toString()).toBe("2026-12-09");
    });

    it("adds the year to a day in another year", () => {
      expect(layoutFor(CalendarView.Day, date("2027-01-01"), today).label).toBe(
        "Friday, January 1, 2027",
      );
    });

    it("abbreviates the label when compact", () => {
      const layout = layoutFor(CalendarView.Day, today, today, true);
      expect(layout.label).toBe("Tue, Dec 8");
      expect(layout.days).toBe(1);
      expect(layout.stepLabel).toBe("day");
    });
  });

  describe("agenda", () => {
    it("shows two weeks from the anchor", () => {
      const layout = layoutFor(CalendarView.Agenda, date("2026-12-25"), today);
      expect(layout.start.toString()).toBe("2026-12-25");
      expect(layout.days).toBe(14);
      expect(layout.label).toMatch(/^Dec 25, 2026\s–\sJan 7, 2027$/);
      expect(layout.stepLabel).toBe("two weeks");
      expect(layout.previous.toString()).toBe("2026-12-11");
      expect(layout.next.toString()).toBe("2027-01-08");
      expect(layout.newEventDate.toString()).toBe("2026-12-25");
      expect(layout.month).toBeNull();
    });

    it("contains today only when it starts today", () => {
      expect(layoutFor(CalendarView.Agenda, today, today).containsToday).toBe(
        true,
      );
      expect(
        layoutFor(CalendarView.Agenda, date("2026-12-07"), today).containsToday,
      ).toBe(false);
    });
  });
});
