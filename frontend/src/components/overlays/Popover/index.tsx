import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { compactQuery, useMediaQuery } from "../../../utils/media";
import {
  OverlaySide,
  useOverlayPlacement,
  type OverlayAnchor,
} from "../../../utils/overlay";
import { Modal } from "../Modal";
import styles from "./styles.module.css";

const defaultSides: OverlaySide[] = [
  OverlaySide.Right,
  OverlaySide.Left,
  OverlaySide.Bottom,
  OverlaySide.Top,
];

export interface IPopoverProps {
  open: boolean;
  /** The tapped element, or a box such as the point tapped in an empty slot. */
  anchor: OverlayAnchor | null;
  /** Called for Escape, a tap outside and the close button. */
  onClose: () => void;
  title: string;
  children: ReactNode;
}

function AnchoredPanel({
  open,
  anchor,
  onClose,
  title,
  children,
}: IPopoverProps) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // Show before placing: a closed popover has no size to measure.
  useLayoutEffect(() => {
    const element = panel.current;
    if (!element) return;
    const shown = element.matches(":popover-open");
    if (open && !shown) {
      element.showPopover();
      // Only now is the content focusable: start on its first field, if any.
      const field = element.querySelector<HTMLElement>(
        "input:not([disabled]), select:not([disabled]), textarea:not([disabled])",
      );
      (field ?? element).focus();
    }
    if (!open && shown) element.hidePopover();
    return () => {
      // A popover does not return focus by itself unless opened by `popovertarget`.
      if (open && anchor instanceof HTMLElement && anchor.isConnected)
        anchor.focus();
    };
  }, [open, anchor]);

  const placement = useOverlayPlacement(panel, anchor, open, defaultSides);

  return (
    <div
      ref={panel}
      className={styles.panel}
      popover="auto"
      role="dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      style={
        placement
          ? { top: placement.top, left: placement.left }
          : // Not `visibility: hidden`, which would block focusing the panel.
            { opacity: 0 }
      }
      onKeyDown={(event) => {
        // Native Escape light-dismiss is not reliable in every engine.
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }
      }}
      onToggle={(event) => {
        // Skip a stale close when the panel has already been reopened.
        if (
          event.newState === "closed" &&
          open &&
          !event.currentTarget.matches(":popover-open")
        )
          onClose();
      }}
    >
      {open && (
        <>
          <header className={styles.header}>
            <h2 className={styles.title} id={titleId}>
              {title}
            </h2>
            <button
              className={styles.close}
              type="button"
              aria-label="Close"
              onClick={onClose}
            >
              ×
            </button>
          </header>
          <div className={styles.body}>{children}</div>
        </>
      )}
    </div>
  );
}

/**
 * A panel that opens on a tap, beside what was tapped. It closes on Escape or a
 * tap outside. On phones it is a bottom sheet instead, since a small panel
 * beside a finger-sized target does not fit.
 */
export function Popover(props: IPopoverProps) {
  const compact = useMediaQuery(compactQuery);
  if (compact)
    return (
      <Modal open={props.open} onClose={props.onClose} title={props.title}>
        {props.children}
      </Modal>
    );
  return <AnchoredPanel {...props} />;
}
