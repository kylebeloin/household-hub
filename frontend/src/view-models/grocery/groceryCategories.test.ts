import { describe, expect, it } from "@jest/globals";
import type { IGroceryItem } from "../../models";
import { categorySuggestions, groupByCategory } from "./groceryCategories";

const item = (id: string, category: string | null): IGroceryItem => ({
  id,
  listId: "list-1",
  name: id,
  quantity: null,
  category,
  addedBy: "alex",
  checkedAt: null,
  checkedBy: null,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
});

describe("groupByCategory", () => {
  it("is empty for no items", () => {
    expect(groupByCategory([])).toEqual([]);
  });

  it("groups alphabetically with uncategorised last, keeping item order", () => {
    const groups = groupByCategory([
      item("loose", null),
      item("milk", "Dairy"),
      item("bread", "Bakery"),
      item("cheese", "Dairy"),
      item("foil", null),
    ]);

    expect(
      groups.map((group) => [group.category, group.items.map((i) => i.id)]),
    ).toEqual([
      ["Bakery", ["bread"]],
      ["Dairy", ["milk", "cheese"]],
      [null, ["loose", "foil"]],
    ]);
  });

  it("merges categories that differ only in case, named by the first", () => {
    const groups = groupByCategory([
      item("apples", "produce"),
      item("pears", "Produce"),
      item("bananas", "PRODUCE"),
    ]);

    expect(groups).toHaveLength(1);
    expect(groups[0].category).toBe("produce");
    expect(groups[0].items.map((i) => i.id)).toEqual([
      "apples",
      "pears",
      "bananas",
    ]);
  });

  it("sorts without regard to case", () => {
    const groups = groupByCategory([
      item("a", "pantry"),
      item("b", "Bakery"),
      item("c", "dairy"),
    ]);

    expect(groups.map((group) => group.category)).toEqual([
      "Bakery",
      "dairy",
      "pantry",
    ]);
  });
});

describe("categorySuggestions", () => {
  it("offers the defaults for an empty list", () => {
    expect(categorySuggestions([])).toEqual([
      "Bakery",
      "Dairy",
      "Frozen",
      "Household",
      "Meat",
      "Pantry",
      "Produce",
    ]);
  });

  it("puts the list's own categories first and skips defaults it already uses in any case", () => {
    expect(
      categorySuggestions([
        item("a", "Snacks"),
        item("b", null),
        item("c", "dairy"),
        item("d", "snacks"),
      ]),
    ).toEqual([
      "Snacks",
      "dairy",
      "Bakery",
      "Frozen",
      "Household",
      "Meat",
      "Pantry",
      "Produce",
    ]);
  });
});
