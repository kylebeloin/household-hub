import { useId } from "react";
import { Link } from "react-router";
import { dueChoresWithCompletions } from "../../../contexts/chore";
import { pageRefreshMs } from "../../../utils/resource";
import { groceryPath } from "../../../view-models/grocery";
import {
  TodayTab,
  useGroceryChecklistViewModel,
  useMyTasksViewModel,
  useTodayGroceriesViewModel,
  useTodayViewModel,
} from "../../../view-models/today";
import { GroceryListBoundary } from "../../grocery/GroceryListBoundary";
import { OpenGroceryListsBoundary } from "../../grocery/OpenGroceryListsBoundary";
import { HouseholdResourceBoundary } from "../../household/HouseholdResourceBoundary";
import { TabPanel, Tabs, type ITab } from "../../navigation/Tabs";
import { TodoBoundary } from "../../todo/TodoBoundary";
import { CheckList } from "../CheckList";
import { CheckListFallback } from "../CheckList/Fallback";
import { Card } from "../../content/Card";
import styles from "./styles.module.css";

const tabs: readonly ITab<TodayTab>[] = [
  { value: TodayTab.Tasks, label: "Tasks" },
  { value: TodayTab.Groceries, label: "Groceries" },
];

function MyTasks() {
  const vm = useMyTasksViewModel();
  return <CheckList items={vm.items} empty="All done for now." />;
}

function Tasks() {
  const fallback = <CheckListFallback label="Loading your tasks" />;
  return (
    <TodoBoundary fallback={fallback} refreshEvery={pageRefreshMs}>
      <HouseholdResourceBoundary
        resource={dueChoresWithCompletions}
        purpose="to share chores"
        failure="Unable to load chores."
        notification={{
          key: "due-chores-unavailable",
          message: "We couldn't load your chores. Please try again.",
        }}
        fallback={fallback}
        refreshEvery={pageRefreshMs}
      >
        <MyTasks />
      </HouseholdResourceBoundary>
    </TodoBoundary>
  );
}

function GroceryChecklist() {
  const vm = useGroceryChecklistViewModel();
  return <CheckList items={vm.items} empty="Nothing left to buy." />;
}

function OpenLists() {
  const vm = useTodayGroceriesViewModel();
  const id = useId();
  if (!vm.lists.length) {
    return <p className={styles.empty}>Nothing to buy.</p>;
  }
  return vm.lists.map((list) => (
    <section
      key={list.id}
      className={styles.group}
      aria-labelledby={`${id}-${list.id}`}
    >
      <h3 className={styles.groupHeading} id={`${id}-${list.id}`}>
        <Link className={styles.link} to={groceryPath(list.id)}>
          {list.name}
        </Link>
      </h3>
      <GroceryListBoundary
        listId={list.id}
        fallback={<CheckListFallback label={`Loading ${list.name}`} />}
        refreshEvery={pageRefreshMs}
      >
        <GroceryChecklist />
      </GroceryListBoundary>
    </section>
  ));
}

function Groceries() {
  return (
    <OpenGroceryListsBoundary
      fallback={<CheckListFallback label="Loading groceries" />}
      refreshEvery={pageRefreshMs}
    >
      <OpenLists />
    </OpenGroceryListsBoundary>
  );
}

/** Everything the signed-in user can tick off now: their tasks, or what is left to buy. */
export function TodayCard() {
  const vm = useTodayViewModel();
  const id = useId();
  const panelId = `${id}-panel`;
  const panel = vm.tab === TodayTab.Tasks ? <Tasks /> : <Groceries />;
  return (
    <Card className={styles.card} aria-labelledby={id}>
      <div className={styles.header}>
        <h2 className={styles.heading} id={id}>
          Today
        </h2>
        <Tabs
          label="Checklist"
          tabs={tabs}
          idPrefix={id}
          panelId={panelId}
          value={vm.tab}
          onChange={vm.setTab}
        />
      </div>
      <TabPanel id={panelId} labelledBy={`${id}-${vm.tab}`} value={vm.tab}>
        {panel}
      </TabPanel>
    </Card>
  );
}
