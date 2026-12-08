import { LoadingRegion, Skeleton } from "../../loading";
import { KioskActions } from "../KioskActions";
import { KioskAgendaFallback } from "../KioskAgenda/Fallback";
import { KioskChoresFallback } from "../KioskChores/Fallback";
import { KioskGroceriesFallback } from "../KioskGroceries/Fallback";
import { KioskTodosFallback } from "../KioskTodos/Fallback";
import styles from "./styles.module.css";

export function KioskFallback() {
  return (
    <>
      <div className={styles.top}>
        <LoadingRegion label="Loading the kiosk">
          <div className={styles.header}>
            <p className={styles.clock}>
              <Skeleton width="3.5em" />
            </p>
            <p className={styles.date}>
              <Skeleton width="12em" />
            </p>
          </div>
        </LoadingRegion>
        <KioskActions />
      </div>
      <div className={styles.panels}>
        <div className={styles.events}>
          <KioskAgendaFallback />
        </div>
        <div className={styles.side}>
          <div className={styles.panel}>
            <KioskChoresFallback />
          </div>
          <div className={styles.panel}>
            <KioskTodosFallback />
          </div>
          <div className={styles.panel}>
            <KioskGroceriesFallback />
          </div>
        </div>
      </div>
    </>
  );
}
