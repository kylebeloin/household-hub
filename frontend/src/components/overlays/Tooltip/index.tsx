import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { OverlaySide, useOverlayPlacement } from "../../../utils/overlay";
import styles from "./styles.module.css";

const hoverDelayMs = 500;
const tooltipSides: OverlaySide[] = [OverlaySide.Top, OverlaySide.Bottom];

/** Props to spread on the element a tooltip describes. */
export interface ITooltipTriggerProps {
  ref: (element: HTMLElement | null) => void;
  "aria-describedby": string;
  onPointerEnter: (event: PointerEvent) => void;
  onPointerLeave: () => void;
  onFocus: (event: FocusEvent) => void;
  onBlur: () => void;
}

interface ITooltipProps {
  content: string;
  children: (trigger: ITooltipTriggerProps) => ReactNode;
}

/**
 * A short hint on mouse hover (after a delay) or keyboard focus. Touch screens
 * never show it, so it may only repeat what is already available, such as a
 * button's accessible name.
 */
export function Tooltip({ content, children }: ITooltipProps) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const [trigger, setTrigger] = useState<HTMLElement | null>(null);
  const [hovering, setHovering] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!hovering) return;
    const timer = setTimeout(() => setOpen(true), hoverDelayMs);
    return () => clearTimeout(timer);
  }, [hovering]);

  // Show before placing: a closed popover has no size to measure.
  useLayoutEffect(() => {
    const element = panel.current;
    if (!element) return;
    const shown = element.matches(":popover-open");
    if (open && !shown) element.showPopover();
    if (!open && shown) element.hidePopover();
  }, [open]);

  const placement = useOverlayPlacement(panel, trigger, open, tooltipSides);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  function hide() {
    setHovering(false);
    setOpen(false);
  }

  return (
    <>
      {children({
        ref: setTrigger,
        "aria-describedby": id,
        onPointerEnter: (event) => {
          if (event.pointerType === "mouse") setHovering(true);
        },
        onPointerLeave: hide,
        onFocus: (event) => {
          if (event.currentTarget.matches(":focus-visible")) setOpen(true);
        },
        onBlur: hide,
      })}
      <div
        ref={panel}
        id={id}
        className={styles.tooltip}
        popover="manual"
        role="tooltip"
        style={
          placement
            ? { top: placement.top, left: placement.left }
            : { visibility: "hidden" }
        }
      >
        {content}
      </div>
    </>
  );
}
