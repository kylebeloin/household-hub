import {
  ViewTransition,
  type ReactElement,
  type ViewTransitionInstance,
} from "react";
import { CalendarTransition } from "../../../view-models/calendar";

const dayExpansion = CalendarTransition.ExpandDays;

const dayMove = { [dayExpansion]: "calendar-day-move", default: "none" };
const columnShrink = {
  [dayExpansion]: "calendar-column-shrink",
  default: "none",
};
const dayEnter = { [dayExpansion]: "calendar-day-enter", default: "none" };

/** Columns only narrow: hold every frame at the final row so the hours never slide vertically. */
function keepColumnRow({ name }: ViewTransitionInstance, types: string[]) {
  if (!types.includes(dayExpansion)) return;
  const pseudoElement = `::view-transition-group(${name})`;
  const effect = document
    .getAnimations()
    .map((animation) => animation.effect)
    .find(
      (candidate): candidate is KeyframeEffect =>
        candidate instanceof KeyframeEffect &&
        candidate.pseudoElement === pseudoElement,
    );
  if (!effect) return;
  const frames = effect.getKeyframes();
  const last = frames.at(-1)?.transform;
  if (typeof last !== "string") return;
  const top = new DOMMatrix(last).m42;
  effect.setKeyframes(
    frames.map((frame) => {
      if (typeof frame.transform !== "string") return frame;
      const transform = new DOMMatrix(frame.transform);
      transform.m42 = top;
      return { ...frame, transform: transform.toString() };
    }),
  );
}

export function CalendarDayTransition({
  part,
  date,
  children,
}: {
  part: "heading" | "column";
  date: string;
  children: ReactElement;
}) {
  const column = part === "column";
  const move = column ? columnShrink : dayMove;
  return (
    <ViewTransition
      name={`calendar-${part}-${date}`}
      default="none"
      update={move}
      share={move}
      enter={dayEnter}
      onUpdate={column ? keepColumnRow : undefined}
      onShare={column ? keepColumnRow : undefined}
    >
      {children}
    </ViewTransition>
  );
}
