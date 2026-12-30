import {
  CalendarView,
  useCalendarNavigationViewModel,
} from "../../../view-models/calendar";
import { LoadingRegion, Skeleton } from "../../loading";
import { AgendaViewFallback } from "../AgendaView/Fallback";
import { CalendarToolbar } from "../CalendarToolbar";
import { MonthViewFallback } from "../MonthView/Fallback";
import { TimeGridFallback } from "../TimeGrid/Fallback";
import styles from "./styles.module.css";

export function CalendarLoadingFallback() {
  const vm = useCalendarNavigationViewModel();

  return (
    <>
      <CalendarToolbar
        label={vm.rangeLabel}
        month={vm.monthLabel}
        year={vm.yearLabel}
        stepLabel={vm.stepLabel}
        isToday={vm.isToday}
        view={vm.view}
        compact={vm.compact}
        onViewChange={vm.setView}
        onPrevious={vm.previous}
        onNext={vm.next}
        onToday={vm.goToToday}
      >
        <LoadingRegion
          label="Loading calendars"
          className={styles.filterTriggerFallback}
        >
          <Skeleton shape="block" height="100%" />
        </LoadingRegion>
      </CalendarToolbar>
      {vm.month ? (
        <MonthViewFallback days={vm.days} compact={vm.compact} />
      ) : vm.view === CalendarView.Week || vm.view === CalendarView.Day ? (
        <TimeGridFallback
          days={vm.days}
          start={vm.start}
          timeZone={vm.timeZone}
        />
      ) : (
        <AgendaViewFallback
          start={vm.start}
          days={vm.days}
          timeZone={vm.timeZone}
        />
      )}
    </>
  );
}
