import { describe, expect, it } from "@jest/globals";
import { choreSchema, dueChoreSchema } from "./chore";

const id = "6f1c2d3e-4b5a-4c7d-8e9f-0a1b2c3d4e5f";
const stamp = "2026-12-08T17:00:00Z";

const occurrence = {
  id,
  choreId: id,
  assigneeUserId: null,
  dueDate: "2026-12-08",
  status: "open",
  resolvedAt: null,
  resolvedBy: null,
  createdAt: stamp,
  updatedAt: stamp,
};

const chore = {
  id,
  title: "Bins",
  points: 2,
  schedule: "after_completion",
  rrule: null,
  intervalDays: 7,
  startsOn: "2026-12-01",
  assignment: "rotate",
  assigneeUserId: null,
  rotationUserIds: [id],
  createdBy: id,
  createdAt: stamp,
  updatedAt: stamp,
  next: occurrence,
};

describe("choreSchema", () => {
  it("accepts a chore with or without a next occurrence", () => {
    expect(choreSchema.safeParse(chore).success).toBe(true);
    expect(choreSchema.safeParse({ ...chore, next: null }).success).toBe(true);
  });

  it("rejects fractional points and interval days", () => {
    expect(choreSchema.safeParse({ ...chore, points: 1.5 }).success).toBe(
      false,
    );
    expect(choreSchema.safeParse({ ...chore, intervalDays: 0.5 }).success).toBe(
      false,
    );
  });

  it("rejects an unknown schedule or assignment", () => {
    expect(choreSchema.safeParse({ ...chore, schedule: "daily" }).success).toBe(
      false,
    );
    expect(
      choreSchema.safeParse({ ...chore, assignment: "random" }).success,
    ).toBe(false);
  });

  it("rejects a next occurrence with an unknown status", () => {
    expect(
      choreSchema.safeParse({
        ...chore,
        next: { ...occurrence, status: "late" },
      }).success,
    ).toBe(false);
  });
});

describe("dueChoreSchema", () => {
  it("requires the chore's title and points", () => {
    expect(
      dueChoreSchema.safeParse({ ...occurrence, title: "Bins", points: 2 })
        .success,
    ).toBe(true);
    expect(dueChoreSchema.safeParse(occurrence).success).toBe(false);
  });

  it("rejects a due date with a time", () => {
    expect(
      dueChoreSchema.safeParse({
        ...occurrence,
        title: "Bins",
        points: 2,
        dueDate: stamp,
      }).success,
    ).toBe(false);
  });
});
