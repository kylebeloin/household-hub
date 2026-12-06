import { TodoContainer } from "../TodoContainer";
import styles from "./styles.module.css";

export function MyTodosCard() {
  return (
    <div className={styles.container}>
      <TodoContainer summary />
    </div>
  );
}
