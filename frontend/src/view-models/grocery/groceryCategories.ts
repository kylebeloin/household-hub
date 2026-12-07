import type { IGroceryItem } from "../../models";

export interface IGroceryItemGroup {
  /** `null` for items without a category. */
  category: string | null;
  items: IGroceryItem[];
}

/** Offered before the household has categories of its own. */
const defaultCategories = [
  "Bakery",
  "Dairy",
  "Frozen",
  "Household",
  "Meat",
  "Pantry",
  "Produce",
];

const keyOf = (category: string | null) => category?.toLowerCase() ?? "";

/** Groups items by category, ignoring case, alphabetically with uncategorised last; items keep their order. */
export function groupByCategory(items: IGroceryItem[]): IGroceryItemGroup[] {
  const groups = new Map<string, IGroceryItemGroup>();
  for (const item of items) {
    const key = keyOf(item.category);
    const group = groups.get(key) ?? { category: item.category, items: [] };
    group.items.push(item);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) =>
    a.category === null
      ? 1
      : b.category === null
        ? -1
        : a.category.localeCompare(b.category, undefined, {
            sensitivity: "base",
          }),
  );
}

/** The list's own categories first, then defaults it does not already use. */
export function categorySuggestions(items: IGroceryItem[]): string[] {
  const seen = new Map<string, string>();
  for (const category of [
    ...items.map((item) => item.category),
    ...defaultCategories,
  ]) {
    if (category && !seen.has(keyOf(category))) {
      seen.set(keyOf(category), category);
    }
  }
  return [...seen.values()];
}
