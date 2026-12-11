import { useId } from "react";
import { Link } from "react-router";
import { pageRefreshMs } from "../../../utils/resource";
import { useMyTodosViewModel } from "../../../view-models/todo";
import { TodoBoundary } from "../TodoBoundary";
import { MyTodosCardFallback } from "./Fallback";
import { Card } from "../../content/Card";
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
        <p className={styles.empty}>No open to-dos.</p>
      )}
      <Link className={styles.link} to="/todos">
        All to-dos
      </Link>
    </>
  );
}

export function MyTodosCard() {
  const id = useId();
  return (
    <Card className={styles.card} aria-labelledby={id}>
      <h2 className={styles.heading} id={id}>
        My to-dos
      </h2>
      <TodoBoundary
        fallback={<MyTodosCardFallback />}
        refreshEvery={pageRefreshMs}
      >
        <MyTodos />
      </TodoBoundary>
    </Card>
  );
}
