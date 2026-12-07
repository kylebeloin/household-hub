import { useId } from "react";
import { useKioskChoresViewModel } from "../../../view-models/chore";
import { DueChoreList } from "../../chore/DueChoreList";
import { DueChoresBoundary } from "../../chore/DueChoresBoundary";
import { KioskChoresFallback } from "./Fallback";
import styles from "./styles.module.css";

function KioskDueChores() {
  const vm = useKioskChoresViewModel();
  return (
    <DueChoreList items={vm.items} commands={vm.commands} empty="All done." />
  );
}

interface IKioskChoresProps {
  refreshEvery: number;
}

/** Chores due today or overdue, with Done and Skip. */
export function KioskChores({ refreshEvery }: IKioskChoresProps) {
  const id = useId();
  return (
    <section className={styles.panel} aria-labelledby={id}>
      <h2 className={styles.heading} id={id}>
        Chores
      </h2>
      <DueChoresBoundary
        fallback={<KioskChoresFallback />}
        refreshEvery={refreshEvery}
      >
        <KioskDueChores />
      </DueChoresBoundary>
    </section>
  );
}
