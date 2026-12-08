import { useId } from "react";
import { useKioskChoresViewModel } from "../../../view-models/chore";
import { DueChoreList } from "../../chore/DueChoreList";
import { DueChoresBoundary } from "../../chore/DueChoresBoundary";
import { KioskChoresFallback } from "./Fallback";
import styles from "./styles.module.css";

interface IKioskDueChoresProps {
  personId: string | null;
}

function KioskDueChores({ personId }: IKioskDueChoresProps) {
  const vm = useKioskChoresViewModel(personId);
  return (
    <DueChoreList items={vm.items} commands={vm.commands} empty="All done." />
  );
}

interface IKioskChoresProps {
  refreshEvery: number;
  personId: string | null;
}

/** Chores due today or overdue, overdue first, with Done and Skip. */
export function KioskChores({ refreshEvery, personId }: IKioskChoresProps) {
  const id = useId();
  return (
    <section className={styles.panel} aria-labelledby={id}>
      <h2 className={styles.heading} id={id}>
        Chores today
      </h2>
      <DueChoresBoundary
        fallback={<KioskChoresFallback />}
        refreshEvery={refreshEvery}
      >
        <KioskDueChores personId={personId} />
      </DueChoresBoundary>
    </section>
  );
}
