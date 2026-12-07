import { useId } from "react";
import { Link } from "react-router";
import { useMyTodosViewModel } from "../../../view-models/todo";
import { TodoBoundary } from "../TodoBoundary";
import { MyTodosCardFallback } from "./Fallback";
import styles from "./styles.module.css";

function MyTodos() {
  const vm = useMyTodosViewModel();
  return (
    <>
      {vm.items.length ? (
        <ul className={styles.list}>
          {vm.items.map((item) => (
            <li key={item.id} className={styles.item}>
              {item.title}
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>You have no open to-dos.</p>
      )}
      <div className={styles.actions}>
        <Link className={styles.link} to="/todos">
          Manage to-dos
        </Link>
        <button
          className={styles.button}
          type="button"
          disabled={vm.isRefreshing}
          onClick={vm.refresh}
        >
          Refresh
        </button>
      </div>
    </>
  );
}

export function MyTodosCard() {
  const id = useId();
  return (
    <section className={styles.card} aria-labelledby={id}>
      <h2 className={styles.heading} id={id}>
        My to-dos
      </h2>
      <TodoBoundary fallback={<MyTodosCardFallback />}>
        <MyTodos />
      </TodoBoundary>
    </section>
  );
}
