import { describe, expect, it } from "@jest/globals";
import { Temporal } from "../../utils/time";
import {
  deadlineDraft,
  deadlineError,
  deadlineInstant,
  deadlineLabel,
  isOverdue,
} from "./todoDeadline";

const zone = "America/New_York";
const now = Temporal.Instant.from("2026-05-14T16:00:00Z").toZonedDateTimeISO(
  zone,
);
const item = (dueAt: string | null, completedAt: string | null = null) => ({
  dueAt,
  completedAt,
});

describe("to-do deadlines", () => {
  it("converts between the fields and an instant in the viewer's zone", () => {
    const draft = { date: "2026-05-14", time: "17:00" };

    expect(deadlineInstant(draft, zone)).toBe("2026-05-14T21:00:00Z");
    expect(deadlineDraft("2026-05-14T21:00:00Z", zone)).toEqual(draft);
    expect(deadlineInstant({ date: "", time: "" }, zone)).toBeNull();
  });

  it("needs both the date and the time, or neither", () => {
    expect(deadlineError({ date: "", time: "" })).toBeNull();
    expect(deadlineError({ date: "2026-05-14", time: "" })).not.toBeNull();
    expect(deadlineError({ date: "", time: "17:00" })).not.toBeNull();
  });

  it("is overdue only while open and past the deadline", () => {
    const past = "2026-05-14T15:59:00Z";

    expect(isOverdue(item(past), now)).toBe(true);
    expect(isOverdue(item(past, past), now)).toBe(false);
    expect(isOverdue(item("2026-05-14T16:00:00Z"), now)).toBe(false);
    expect(isOverdue(item(null), now)).toBe(false);
  });

  it("names nearby days as they fall in the viewer's zone", () => {
    const label = (dueAt: string) => deadlineLabel(item(dueAt), now);

    // 02:00 UTC on the 15th is still the 14th in New York.
    expect(label("2026-05-15T02:00:00Z")).toMatch(/^Due today, /);
    expect(label("2026-05-15T16:00:00Z")).toMatch(/^Due tomorrow, /);
    expect(label("2026-05-13T16:00:00Z")).toMatch(/^Overdue · yesterday, /);
    expect(label("2026-05-28T16:00:00Z")).toMatch(/^Due .*28/);
  });
});
