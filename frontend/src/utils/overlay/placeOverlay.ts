/** A box in viewport coordinates, as `getBoundingClientRect` returns. */
export interface IOverlayRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const OverlaySide = {
  Top: "top",
  Right: "right",
  Bottom: "bottom",
  Left: "left",
} as const;

export type OverlaySide = (typeof OverlaySide)[keyof typeof OverlaySide];

export interface IOverlayPlacement {
  top: number;
  left: number;
  side: OverlaySide;
}

interface IPlaceOptions {
  /** Sides to try, first that fits wins. */
  sides?: OverlaySide[];
  /** Space between the anchor and the panel. */
  gap?: number;
  /** Space kept between the panel and the viewport edge. */
  margin?: number;
}

/**
 * Places `panel` beside `anchor` on the first side in `sides` where it fits
 * inside the viewport, else on the side with the most room, then slides it
 * along that side so it stays on screen.
 */
export function placeOverlay(
  anchor: IOverlayRect,
  panel: { width: number; height: number },
  viewport: { width: number; height: number },
  {
    sides = [
      OverlaySide.Right,
      OverlaySide.Left,
      OverlaySide.Bottom,
      OverlaySide.Top,
    ],
    gap = 8,
    margin = 8,
  }: IPlaceOptions = {},
): IOverlayPlacement {
  const right = anchor.left + anchor.width;
  const bottom = anchor.top + anchor.height;
  const room: Record<OverlaySide, number> = {
    top: anchor.top - gap - margin,
    bottom: viewport.height - bottom - gap - margin,
    left: anchor.left - gap - margin,
    right: viewport.width - right - gap - margin,
  };
  const needed = (side: OverlaySide) =>
    side === OverlaySide.Top || side === OverlaySide.Bottom
      ? panel.height
      : panel.width;
  const side =
    sides.find((candidate) => room[candidate] >= needed(candidate)) ??
    sides.reduce((best, candidate) =>
      room[candidate] - needed(candidate) > room[best] - needed(best)
        ? candidate
        : best,
    );

  const clamp = (value: number, size: number, limit: number) =>
    Math.min(Math.max(value, margin), Math.max(margin, limit - size - margin));
  const centredX = anchor.left + anchor.width / 2 - panel.width / 2;
  const centredY = anchor.top + anchor.height / 2 - panel.height / 2;

  switch (side) {
    case OverlaySide.Top:
      return {
        side,
        top: clamp(
          anchor.top - gap - panel.height,
          panel.height,
          viewport.height,
        ),
        left: clamp(centredX, panel.width, viewport.width),
      };
    case OverlaySide.Bottom:
      return {
        side,
        top: clamp(bottom + gap, panel.height, viewport.height),
        left: clamp(centredX, panel.width, viewport.width),
      };
    case OverlaySide.Left:
      return {
        side,
        top: clamp(centredY, panel.height, viewport.height),
        left: clamp(
          anchor.left - gap - panel.width,
          panel.width,
          viewport.width,
        ),
      };
    case OverlaySide.Right:
      return {
        side,
        top: clamp(centredY, panel.height, viewport.height),
        left: clamp(right + gap, panel.width, viewport.width),
      };
  }
}
