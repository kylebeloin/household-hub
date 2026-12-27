import { useId, ViewTransition } from "react";
import { dueChoresWithCompletions } from "../../../contexts/chore";
import { supportsNestedViewTransitions } from "../../../utils/motion";
import { useKioskTasksViewModel } from "../../../view-models/today";
import { CheckList } from "../../today/CheckList";
import { HouseholdResourceBoundary } from "../../household/HouseholdResourceBoundary";
import { TodoBoundary } from "../../todo/TodoBoundary";
import { KioskTasksFallback } from "./Fallback";
import styles from "./styles.module.css";

interface IKioskTasksProps {
  refreshEvery: number;
  personId: string | null;
}

interface IKioskTaskContentProps {
  headingId: string;
  personId: string | null;
}

function KioskTaskContent({ headingId, personId }: IKioskTaskContentProps) {
  const vm = useKioskTasksViewModel(personId);
  return (
    <>
      <div className={styles.headingRow}>
        <h2 className={styles.heading} id={headingId}>
          Tasks
        </h2>
        <span
          className={styles.count}
          aria-label={`${vm.openCount} open tasks`}
        >
          {vm.openCount}
        </span>
        {vm.overdueCount > 0 && (
          <span className={styles.overdue}>{vm.overdueCount} overdue</span>
        )}
      </div>
      <CheckList items={vm.items} empty="All done." />
    </>
  );
}

/** One checkable list of chores and to-dos for the selected household member. */
export function KioskTasks({ refreshEvery, personId }: IKioskTasksProps) {
  const id = useId();
  const panel = (
    <section className={styles.panel} aria-labelledby={id}>
      <TodoBoundary
        fallback={<KioskTasksFallback />}
        refreshEvery={refreshEvery}
      >
        <HouseholdResourceBoundary
          resource={dueChoresWithCompletions}
          purpose="to share chores"
          failure="Unable to load chores."
          notification={{
            key: "kiosk-chores-unavailable",
            message: "We couldn't load your chores. Please try again.",
          }}
          fallback={<KioskTasksFallback />}
          refreshEvery={refreshEvery}
        >
          <KioskTaskContent headingId={id} personId={personId} />
        </HouseholdResourceBoundary>
      </TodoBoundary>
    </section>
  );
  // Named only when the task count or list changes, so moving tasks stay clipped to the panel.
  return supportsNestedViewTransitions ? (
    <ViewTransition default="none" update="task-checklist">
      {panel}
    </ViewTransition>
  ) : (
    panel
  );
}
