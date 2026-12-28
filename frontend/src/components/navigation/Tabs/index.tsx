import {
  addTransitionType,
  startTransition,
  useRef,
  ViewTransition,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Button } from "../../actions/Button";
import { supportsNestedViewTransitions } from "../../../utils/motion";
import { classes } from "../../../utils/styles/classes";
import styles from "./styles.module.css";

/** Transition types added when the tab changes, so a panel can slide the matching way. */
export const tabTransition = {
  next: "tabs-next",
  previous: "tabs-previous",
} as const;

const panelEnter = {
  [tabTransition.next]: "panel-enter-next",
  [tabTransition.previous]: "panel-enter-previous",
  default: "none",
};
const panelExit = {
  [tabTransition.next]: "panel-exit-next",
  [tabTransition.previous]: "panel-exit-previous",
  default: "none",
};
// Clips the slides during tab changes only, so content updates inside the panel don't start one.
const panelUpdate = {
  [tabTransition.next]: "tab-panel",
  [tabTransition.previous]: "tab-panel",
  default: "none",
};

export interface ITab<T extends string> {
  value: T;
  label: string;
}

interface ITabPanelProps<T extends string> {
  id: string;
  labelledBy: string;
  value: T;
  children: ReactNode;
  tabIndex?: number;
}

/** Keeps one accessible tab panel mounted while its keyed content slides between tabs. */
export function TabPanel<T extends string>({
  id,
  labelledBy,
  value,
  children,
  tabIndex,
}: ITabPanelProps<T>) {
  if (!supportsNestedViewTransitions)
    return (
      <div
        id={id}
        role="tabpanel"
        aria-labelledby={labelledBy}
        tabIndex={tabIndex}
      >
        {children}
      </div>
    );
  return (
    <ViewTransition
      default="none"
      update={panelUpdate}
      onUpdate={({ name }, types) => {
        if (
          !types.some(
            (type) =>
              type === tabTransition.next || type === tabTransition.previous,
          )
        )
          return;
        const panel = document.getElementById(id);
        const main = panel?.closest("main");
        if (!panel || !main) return;
        // The snapshot is outside the live scroller during tab changes.
        const bounds = panel.getBoundingClientRect();
        const viewport = main.getBoundingClientRect();
        const clip = `inset(${Math.max(0, viewport.top - bounds.top)}px 0 ${Math.max(0, bounds.bottom - viewport.bottom)}px 0)`;
        const animation = document.documentElement.animate(
          { clipPath: [clip, clip] },
          {
            fill: "both",
            pseudoElement: `::view-transition-group(${name})`,
          },
        );
        return () => animation.cancel();
      }}
    >
      <div
        id={id}
        className={styles.panel}
        role="tabpanel"
        aria-labelledby={labelledBy}
        tabIndex={tabIndex}
      >
        <ViewTransition
          key={value}
          default="none"
          enter={panelEnter}
          exit={panelExit}
        >
          <div className={styles.slide}>{children}</div>
        </ViewTransition>
      </div>
    </ViewTransition>
  );
}

interface ITabsProps<T extends string> {
  /** The tab list's accessible name. */
  label: string;
  tabs: readonly ITab<T>[];
  /** Prefix for the tab ids; the panel is labelled by `${idPrefix}-${value}`. */
  idPrefix: string;
  panelId: string;
  value: T;
  onChange: (value: T) => void;
}

/** A tab list with arrow-key, Home and End navigation; the caller renders the one panel. */
export function Tabs<T extends string>({
  label,
  tabs,
  idPrefix,
  panelId,
  value,
  onChange,
}: ITabsProps<T>) {
  const buttons = useRef(new Map<T, HTMLButtonElement>());
  const isActive = (tabValue: T) => value === tabValue;

  function handleTabChange(tabValue: T) {
    if (tabValue === value) return;
    if (
      supportsNestedViewTransitions &&
      document.documentElement.matches(
        ":active-view-transition-type(tabs-next, tabs-previous)",
      )
    ) {
      // A repeat selection must interrupt the slide, not queue behind it.
      onChange(tabValue);
      return;
    }
    const indexOf = (target: T) =>
      tabs.findIndex((tab) => tab.value === target);
    startTransition(() => {
      addTransitionType(
        indexOf(tabValue) > indexOf(value)
          ? tabTransition.next
          : tabTransition.previous,
      );
      onChange(tabValue);
    });
  }

  function handleKeyDown(event: KeyboardEvent, index: number) {
    const offsets: Record<string, number> = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      Home: 0,
      End: tabs.length - 1,
    };
    const target = offsets[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const next = tabs[(target + tabs.length) % tabs.length].value;
    handleTabChange(next);
    buttons.current.get(next)?.focus();
  }

  return (
    <div className={styles.tabs} role="tablist" aria-label={label}>
      {tabs.map((tab, index) => (
        <Button
          className={classes(styles.tab, isActive(tab.value) && styles.active)}
          grouped={tabs.length > 1}
          key={tab.value}
          ref={(button) => {
            if (button) buttons.current.set(tab.value, button);
            else buttons.current.delete(tab.value);
          }}
          variant={"outline"}
          id={`${idPrefix}-${tab.value}`}
          type="button"
          role="tab"
          aria-selected={isActive(tab.value)}
          aria-controls={panelId}
          tabIndex={isActive(tab.value) ? 0 : -1}
          onClick={() => handleTabChange(tab.value)}
          onKeyDown={(event) => handleKeyDown(event, index)}
        >
          {isActive(tab.value) && (
            <ViewTransition
              name={`${idPrefix}-indicator`}
              default="none"
              share="tab-indicator"
            >
              <span className={styles.indicator} />
            </ViewTransition>
          )}
          <span className={styles.label}>{tab.label}</span>
        </Button>
      ))}
    </div>
  );
}
