import { useCalendarNavigationViewModel } from "../../../view-models/calendar";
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
        list={vm.list}
        compact={vm.compact}
        onViewChange={vm.transitionView}
        onListToggle={vm.toggleList}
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
      {vm.list ? (
        <AgendaViewFallback
          start={vm.start}
          days={vm.days}
          timeZone={vm.timeZone}
        />
      ) : vm.month ? (
        <MonthViewFallback days={vm.days} compact={vm.compact} />
      ) : (
        <TimeGridFallback days={vm.days} />
      )}
    </>
  );
}
