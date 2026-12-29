import { useTheme } from "../../../contexts/theme";
import {
  CalendarView,
  useCalendarNavigationViewModel,
} from "../../../view-models/calendar";
import { LoadingRegion, Skeleton } from "../../loading";
import { AgendaViewFallback } from "../AgendaView/Fallback";
import filterStyles from "../CalendarFilter/styles.module.css";
import { CalendarToolbar } from "../CalendarToolbar";
import { MonthViewFallback } from "../MonthView/Fallback";
import { TimeGridFallback } from "../TimeGrid/Fallback";
import styles from "./styles.module.css";

export function CalendarLoadingFallback() {
  const vm = useCalendarNavigationViewModel();
  const filterInDialog = useTheme().family === "aurora" || vm.compact;

  return (
    <>
      <CalendarToolbar
        label={vm.rangeLabel}
        month={vm.monthLabel}
        year={vm.yearLabel}
        stepLabel={vm.stepLabel}
        isToday={vm.isToday}
        todayDay={vm.todayDay}
        view={vm.view}
        compact={vm.compact}
        onViewChange={vm.setView}
        onPrevious={vm.previous}
        onNext={vm.next}
        onToday={vm.goToToday}
      >
        {filterInDialog && (
          <LoadingRegion
            label="Loading calendars"
            className={styles.filterTriggerFallback}
          >
            <Skeleton shape="block" height="100%" />
          </LoadingRegion>
        )}
      </CalendarToolbar>
      {!filterInDialog && (
        <LoadingRegion label="Loading calendars" className={styles.controls}>
          <fieldset className={filterStyles.filter}>
            <legend className={filterStyles.legend}>Calendars</legend>
            <span className={filterStyles.option}>
              <Skeleton width="6rem" />
            </span>
          </fieldset>
          <Skeleton shape="control" width="10rem" />
        </LoadingRegion>
      )}
      {vm.month ? (
        <MonthViewFallback />
      ) : vm.view === CalendarView.Week || vm.view === CalendarView.Day ? (
        <TimeGridFallback
          days={vm.days}
          start={vm.start}
          isToday={vm.isToday}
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
