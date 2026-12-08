import { TodoTab } from "../../../view-models/todo";
import { Tabs, type ITab } from "../../navigation/Tabs";

const tabs: readonly ITab<TodoTab>[] = [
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

export function TodoTabs(props: ITodoTabsProps) {
  return <Tabs label="To-do assignee" tabs={tabs} {...props} />;
}
