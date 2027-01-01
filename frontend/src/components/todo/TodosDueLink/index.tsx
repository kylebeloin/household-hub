import { Suspense } from "react";
import { Link } from "react-router";
import {
  ResolveTodos,
  TodosProvider,
  useTodosStore,
} from "../../../contexts/todo";
import { pageRefreshMs, usePolling } from "../../../utils/resource";
import { useTodosDueViewModel } from "../../../view-models/todo";
import { ErrorBoundary } from "../../errors/ErrorBoundary";
import styles from "./styles.module.css";

function DueLink({ date }: { date: string }) {
  const { count, noun } = useTodosDueViewModel(date);
  return (
    count > 0 && (
      <Link className={styles.link} to="/todos">
        {/* One flex item, so the spaces between the words survive. */}
        <span>
          {count} <span className={styles.noun}>{noun} </span>due
        </span>
      </Link>
    )
  );
}

function DueLinkLoader({ date }: { date: string }) {
  const store = useTodosStore();
  usePolling(store.refresh, pageRefreshMs);
  return (
    // An extra on another page: a failed load shows nothing rather than an error.
    <ErrorBoundary resetKeys={[store.promise]}>
      <Suspense>
        <ResolveTodos>
          <DueLink date={date} />
        </ResolveTodos>
      </Suspense>
    </ErrorBoundary>
  );
}

/** Links to the to-do page when any of the viewer's to-dos are due on `date`. */
export function TodosDueLink({ date }: { date: string }) {
  return (
    <TodosProvider>
      <DueLinkLoader date={date} />
    </TodosProvider>
  );
}
