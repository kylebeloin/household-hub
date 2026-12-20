import { useRef, type KeyboardEvent } from "react";
import { Button } from "../../actions/Button";
import styles from "./styles.module.css";

export interface ITab<T extends string> {
  value: T;
  label: string;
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
    onChange(next);
    buttons.current.get(next)?.focus();
  }

  return (
    <div className={styles.tabs} role="tablist" aria-label={label}>
      {tabs.map((tab, index) => (
        <Button
          grouped={tabs.length > 1}
          key={tab.value}
          ref={(button) => {
            if (button) buttons.current.set(tab.value, button);
            else buttons.current.delete(tab.value);
          }}
          variant={value === tab.value ? "primary" : "outline"}
          id={`${idPrefix}-${tab.value}`}
          type="button"
          role="tab"
          aria-selected={value === tab.value}
          aria-controls={panelId}
          tabIndex={value === tab.value ? 0 : -1}
          onClick={() => onChange(tab.value)}
          onKeyDown={(event) => handleKeyDown(event, index)}
        >
          {tab.label}
        </Button>
      ))}
    </div>
  );
}
