import { describe, expect, it } from "@jest/globals";
import { placeSlots } from "./placeSlots";

describe("placeSlots", () => {
  it("places nothing for no slots", () => {
    expect(placeSlots([])).toEqual([]);
  });

  it("gives separate and touching blocks the full width", () => {
    expect(
      placeSlots([
        { start: 60, end: 120 },
        { start: 120, end: 180 },
        { start: 300, end: 360 },
      ]),
    ).toEqual([
      { column: 0, columns: 1 },
      { column: 0, columns: 1 },
      { column: 0, columns: 1 },
    ]);
  });

  it("puts overlapping blocks side by side, in the input's order", () => {
    expect(
      placeSlots([
        { start: 90, end: 150 },
        { start: 60, end: 120 },
      ]),
    ).toEqual([
      { column: 1, columns: 2 },
      { column: 0, columns: 2 },
    ]);
  });

  it("puts the longer of two blocks starting together first", () => {
    expect(
      placeSlots([
        { start: 0, end: 30 },
        { start: 0, end: 90 },
      ]),
    ).toEqual([
      { column: 1, columns: 2 },
      { column: 0, columns: 2 },
    ]);
  });

  it("reuses a freed column within a cluster", () => {
    expect(
      placeSlots([
        { start: 0, end: 120 },
        { start: 30, end: 60 },
        { start: 60, end: 90 },
      ]),
    ).toEqual([
      { column: 0, columns: 2 },
      { column: 1, columns: 2 },
      { column: 1, columns: 2 },
    ]);
  });

  it("shares a column count along a chain of overlaps, then starts afresh", () => {
    expect(
      placeSlots([
        { start: 0, end: 60 },
        { start: 30, end: 90 },
        { start: 70, end: 100 },
        { start: 100, end: 120 },
      ]),
    ).toEqual([
      { column: 0, columns: 2 },
      { column: 1, columns: 2 },
      { column: 0, columns: 2 },
      { column: 0, columns: 1 },
    ]);
  });

  it("opens a column for each block overlapping all the others", () => {
    const placements = placeSlots([
      { start: 0, end: 60 },
      { start: 10, end: 60 },
      { start: 20, end: 60 },
    ]);
    expect(placements.map((placement) => placement.column)).toEqual([0, 1, 2]);
    expect(placements.every((placement) => placement.columns === 3)).toBe(true);
  });
});
