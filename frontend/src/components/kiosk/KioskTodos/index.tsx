import { useId } from "react";
import { useHouseholdTodosViewModel } from "../../../view-models/todo";
import { TodoBoundary } from "../../todo/TodoBoundary";
import { KioskTodosFallback } from "./Fallback";
import styles from "./styles.module.css";

function HouseholdTodos() {
  const vm = useHouseholdTodosViewModel();
  if (!vm.items.length) return <p className={styles.empty}>All done.</p>;
  return (
    <ul className={styles.list}>
      {vm.items.map((item) => (
        <li className={styles.item} key={item.id}>
          <span className={styles.title}>{item.title}</span>
          <span className={styles.assignee}>{item.assignee ?? "Anyone"}</span>
        </li>
      ))}
    </ul>
  );
}

interface IKioskTodosProps {
  refreshEvery: number;
}

/** The household's open to-dos, kept up to date. */
export function KioskTodos({ refreshEvery }: IKioskTodosProps) {
  const id = useId();
  return (
    <section className={styles.panel} aria-labelledby={id}>
      <h2 className={styles.heading} id={id}>
        To-dos
      </h2>
      <TodoBoundary
        fallback={<KioskTodosFallback />}
        refreshEvery={refreshEvery}
      >
        <HouseholdTodos />
      </TodoBoundary>
    </section>
  );
}
