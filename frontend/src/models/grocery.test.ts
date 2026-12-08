import { describe, expect, it } from "@jest/globals";
import { groceryListDetailSchema, groceryListSchema } from "./grocery";

const id = "6f1c2d3e-4b5a-4c7d-8e9f-0a1b2c3d4e5f";
const stamp = "2026-12-08T17:00:00Z";

const list = {
  id,
  name: "Weekly shop",
  tag: null,
  createdBy: id,
  completedAt: null,
  completedBy: null,
  createdAt: stamp,
  updatedAt: stamp,
  itemCount: 2,
  checkedCount: 0,
};

const item = {
  id,
  listId: id,
  name: "Milk",
  quantity: "2 L",
  category: null,
  addedBy: id,
  checkedAt: stamp,
  checkedBy: id,
  createdAt: stamp,
  updatedAt: stamp,
};

describe("groceryListSchema", () => {
  it("accepts a list summary", () => {
    expect(groceryListSchema.safeParse(list).success).toBe(true);
  });

  it.each([
    ["itemCount", -1],
    ["checkedCount", 1.5],
  ])("rejects %s of %p", (field, value) => {
    expect(
      groceryListSchema.safeParse({ ...list, [field]: value }).success,
    ).toBe(false);
  });
});

describe("groceryListDetailSchema", () => {
  it("accepts a list with its items", () => {
    expect(
      groceryListDetailSchema.safeParse({ ...list, items: [item] }).success,
    ).toBe(true);
  });

  it("rejects an item that fails validation", () => {
    expect(
      groceryListDetailSchema.safeParse({
        ...list,
        items: [{ ...item, checkedAt: "yesterday" }],
      }).success,
    ).toBe(false);
  });
});
