import { useRef, type KeyboardEvent } from "react";
import { TodoTab } from "../../../view-models/todo";
import styles from "./styles.module.css";

const tabs = [
  { value: TodoTab.Mine, label: "Mine" },
  { value: TodoTab.Everyone, label: "Everyone" },
];

interface ITodoTabsProps {
  /** Prefix for the tab ids; the panel is labelled by `${idPrefix}-${value}`. */
  idPrefix: string;
  panelId: string;
  value: TodoTab;
  onChange: (value: TodoTab) => void;
}

export function TodoTabs({
  idPrefix,
  panelId,
  value,
  onChange,
}: ITodoTabsProps) {
  const buttons = useRef(new Map<TodoTab, HTMLButtonElement>());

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
    <div className={styles.tabs} role="tablist" aria-label="To-do assignee">
      {tabs.map((tab, index) => (
        <button
          key={tab.value}
          ref={(button) => {
            if (button) buttons.current.set(tab.value, button);
            else buttons.current.delete(tab.value);
          }}
          className={styles.tab}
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
        </button>
      ))}
    </div>
  );
}
