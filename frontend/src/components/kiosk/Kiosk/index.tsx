import { calendarEvents } from "../../../contexts/calendar";
import { HouseholdResourceProvider } from "../../../contexts/household";
import {
  kioskRefreshMs,
  useKioskViewModel,
} from "../../../view-models/calendar";
import { CalendarBoundary } from "../../calendar/CalendarBoundary";
import { CalendarEventsBoundary } from "../../calendar/CalendarEventsBoundary";
import { EventOverlays } from "../../calendar/EventOverlays";
import { KioskActions } from "../KioskActions";
import { KioskAgenda } from "../KioskAgenda";
import { KioskAgendaFallback } from "../KioskAgenda/Fallback";
import { KioskChores } from "../KioskChores";
import { KioskGroceries } from "../KioskGroceries";
import { KioskPeople } from "../KioskPeople";
import { KioskTodos } from "../KioskTodos";
import { KioskFallback } from "./Fallback";
import styles from "./styles.module.css";

function KioskWorkspace() {
  const vm = useKioskViewModel();
  return (
    <>
      <div className={styles.top}>
        <header className={styles.header}>
          <p className={styles.clock}>
            <time dateTime={vm.isoTime}>{vm.time}</time>
          </p>
          <h1 className={styles.date}>{vm.dateLabel}</h1>
        </header>
        <KioskPeople
          members={vm.members}
          personId={vm.personId}
          onChange={vm.setPerson}
        />
        <KioskActions />
      </div>
      <div className={styles.panels}>
        <HouseholdResourceProvider resource={calendarEvents} args={vm.range}>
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
                members={vm.members}
                personId={vm.personId}
                onSelect={vm.openSummary}
                onAdd={vm.add}
              />
            </CalendarEventsBoundary>
          </div>
        </HouseholdResourceProvider>
        <div className={styles.side}>
          <KioskChores refreshEvery={kioskRefreshMs} personId={vm.personId} />
          <KioskTodos refreshEvery={kioskRefreshMs} personId={vm.personId} />
          <KioskGroceries refreshEvery={kioskRefreshMs} />
        </div>
      </div>
    </>
  );
}

/** A full-screen household display: the time, today and the week ahead, chores, to-dos and groceries. */
export function Kiosk() {
  return (
    <div className={styles.kiosk}>
      <CalendarBoundary
        fallback={<KioskFallback />}
        refreshEvery={kioskRefreshMs}
      >
        <KioskWorkspace />
      </CalendarBoundary>
    </div>
  );
}
