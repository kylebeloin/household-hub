import { Link } from "react-router";
import { CalendarEventsProvider } from "../../../contexts/calendar";
import { useFullscreen } from "../../../utils/media";
import {
  kioskRefreshMs,
  useKioskViewModel,
} from "../../../view-models/calendar";
import { CalendarBoundary } from "../../calendar/CalendarBoundary";
import { CalendarEventsBoundary } from "../../calendar/CalendarEventsBoundary";
import { EventOverlays } from "../../calendar/EventOverlays";
import { KioskAgenda } from "../KioskAgenda";
import { KioskAgendaFallback } from "../KioskAgenda/Fallback";
import { KioskChores } from "../KioskChores";
import { KioskGroceries } from "../KioskGroceries";
import { KioskTodos } from "../KioskTodos";
import { KioskFallback } from "./Fallback";
import styles from "./styles.module.css";

function KioskWorkspace() {
  const vm = useKioskViewModel();
  return (
    <>
      <header className={styles.header}>
        <p className={styles.clock}>
          <time dateTime={vm.isoTime}>{vm.time}</time>
        </p>
        <h1 className={styles.date}>{vm.dateLabel}</h1>
      </header>
      <div className={styles.panels}>
        <CalendarEventsProvider range={vm.range}>
          <EventOverlays
            vm={vm}
            timeZone={vm.timeZone}
            calendars={vm.calendars}
            members={vm.members}
          />
          <div className={styles.events}>
            <CalendarEventsBoundary
              fallback={<KioskAgendaFallback />}
              refreshEvery={kioskRefreshMs}
            >
              <KioskAgenda
                timeZone={vm.timeZone}
                now={vm.now}
                calendars={vm.calendars}
                hiddenCalendarIds={vm.hiddenCalendarIds}
                onSelect={vm.openSummary}
                onAdd={vm.add}
              />
            </CalendarEventsBoundary>
          </div>
        </CalendarEventsProvider>
        <div className={styles.side}>
          <KioskTodos refreshEvery={kioskRefreshMs} />
          <KioskChores refreshEvery={kioskRefreshMs} />
          <KioskGroceries refreshEvery={kioskRefreshMs} />
        </div>
      </div>
    </>
  );
}

/** A full-screen household display: the time, today and the week ahead, open to-dos and groceries. */
export function Kiosk() {
  const fullscreen = useFullscreen();
  return (
    <div className={styles.kiosk}>
      <nav className={styles.actions} aria-label="Kiosk">
        {fullscreen.available && (
          <button
            className={styles.action}
            type="button"
            onClick={fullscreen.active ? fullscreen.exit : fullscreen.enter}
          >
            {fullscreen.active ? "Exit full screen" : "Full screen"}
          </button>
        )}
        <Link className={styles.action} to="/">
          Exit kiosk
        </Link>
      </nav>
      <CalendarBoundary
        fallback={<KioskFallback />}
        refreshEvery={kioskRefreshMs}
      >
        <KioskWorkspace />
      </CalendarBoundary>
    </div>
  );
}
