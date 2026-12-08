import { describe, expect, it } from "@jest/globals";
import { OverlaySide, placeOverlay } from "./placeOverlay";

const viewport = { width: 1000, height: 800 };
const panel = { width: 200, height: 100 };

describe("placeOverlay", () => {
  it("places the panel to the right of the anchor, centred vertically, by default", () => {
    const anchor = { top: 300, left: 100, width: 50, height: 40 };

    expect(placeOverlay(anchor, panel, viewport)).toEqual({
      side: OverlaySide.Right,
      top: 270,
      left: 158,
    });
  });

  it("falls back to the next side that fits", () => {
    const anchor = { top: 300, left: 800, width: 100, height: 40 };

    expect(placeOverlay(anchor, panel, viewport)).toEqual({
      side: OverlaySide.Left,
      top: 270,
      left: 592,
    });
  });

  it("tries sides in the given order", () => {
    const anchor = { top: 300, left: 400, width: 100, height: 40 };

    expect(
      placeOverlay(anchor, panel, viewport, {
        sides: [OverlaySide.Bottom, OverlaySide.Top],
      }),
    ).toEqual({ side: OverlaySide.Bottom, top: 348, left: 350 });
    expect(
      placeOverlay(anchor, panel, viewport, { sides: [OverlaySide.Top] }),
    ).toEqual({ side: OverlaySide.Top, top: 192, left: 350 });
  });

  it("uses the side with the most room when none fits", () => {
    const anchor = { top: 0, left: 0, width: 980, height: 750 };
    const result = placeOverlay(anchor, panel, viewport);

    // Bottom has 34px of room for 100px; right has -8px for 200px.
    expect(result.side).toBe(OverlaySide.Bottom);
  });

  it("slides the panel along its side to stay inside the margin", () => {
    const nearTop = { top: 5, left: 100, width: 20, height: 20 };
    const nearBottom = { top: 790, left: 100, width: 20, height: 5 };

    expect(placeOverlay(nearTop, panel, viewport).top).toBe(8);
    expect(
      placeOverlay(nearBottom, panel, viewport, {
        sides: [OverlaySide.Right],
      }).top,
    ).toBe(692);
  });

  it("pins to the margin when the panel is larger than the viewport", () => {
    const anchor = { top: 10, left: 10, width: 10, height: 10 };

    expect(
      placeOverlay(anchor, { width: 2000, height: 2000 }, viewport),
    ).toMatchObject({ top: 8, left: 8 });
  });

  it("honours a custom gap and margin", () => {
    const anchor = { top: 300, left: 100, width: 50, height: 40 };

    expect(
      placeOverlay(anchor, panel, viewport, { gap: 0, margin: 0 }),
    ).toEqual({ side: OverlaySide.Right, top: 270, left: 150 });
  });
});
