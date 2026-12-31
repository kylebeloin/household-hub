import { ViewTransition } from "react";
import { calendarEvents } from "../../../contexts/calendar";
import { HouseholdResourceProvider } from "../../../contexts/household";
import {
  CalendarTransition,
  useCalendarViewModel,
} from "../../../view-models/calendar";
import { AddButton } from "../../actions/AddButton";
import { Button } from "../../actions/Button";
import { IconButton } from "../../actions/IconButton";
import { PageCard } from "../../content/PageCard";
import { FilterIcon } from "../../icons";
import { Swipable } from "../../interaction/Swipable";
import { useNotifyError } from "../../notifications";
import { Modal } from "../../overlays/Modal";
import { AgendaView } from "../AgendaView";
import { AgendaViewFallback } from "../AgendaView/Fallback";
import { CalendarBoundary } from "../CalendarBoundary";
import { CalendarEventsBoundary } from "../CalendarEventsBoundary";
import { CalendarFilter } from "../CalendarFilter";
import { CalendarManager } from "../CalendarManager";
import { CalendarManagerFallback } from "../CalendarManager/Fallback";
import { CalendarSubscriptionsBoundary } from "../CalendarSubscriptionsBoundary";
import { CalendarToolbar } from "../CalendarToolbar";
import { EventOverlays } from "../EventOverlays";
import { MonthView } from "../MonthView";
import { MonthViewFallback } from "../MonthView/Fallback";
import { TimeGrid } from "../TimeGrid";
import { TimeGridFallback } from "../TimeGrid/Fallback";
import { CalendarLoadingFallback } from "./LoadingFallback";
import styles from "./styles.module.css";

const bodyTransition = {
  [CalendarTransition.ZoomOut]: "calendar-zoom-out",
  [CalendarTransition.ZoomIn]: "calendar-zoom-in",
  [CalendarTransition.ShowList]: "calendar-show-list",
  [CalendarTransition.ShowGrid]: "calendar-show-grid",
  [CalendarTransition.MonthToList]: "calendar-body-fade",
  [CalendarTransition.MonthToGrid]: "calendar-body-fade",
  [CalendarTransition.StepNext]: "calendar-step-next",
  [CalendarTransition.StepPrevious]: "calendar-step-previous",
  default: "none",
};

function CalendarWorkspace() {
  const vm = useCalendarViewModel();
  const notifyError = useNotifyError();
  async function saveFilter() {
    const message = await vm.saveFilter();
    if (message) notifyError("calendar-visibility-failed", message);
  }

  const shownCount = vm.calendars.filter((calendar) => calendar.visible).length;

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
        <IconButton
          className={styles.filterTrigger}
          variant="quiet"
          data-filtered={shownCount < vm.calendars.length}
          data-unsaved={vm.isFilterChanged}
          label={`Filter calendars, ${shownCount} of ${vm.calendars.length} shown${vm.isFilterChanged ? ", unsaved" : ""}`}
          aria-haspopup="dialog"
          aria-expanded={vm.isFiltering}
          onClick={vm.toggleFiltering}
        >
          <FilterIcon />
        </IconButton>
      </CalendarToolbar>
      <AddButton label="New event" onClick={vm.openCreate} />
      <Modal
        open={vm.isFiltering}
        title="Filter calendars"
        onClose={vm.toggleFiltering}
      >
        <CalendarFilter
          calendars={vm.calendars}
          changed={vm.isFilterChanged}
          saving={vm.isSavingFilter}
          onToggle={vm.toggleCalendar}
          onSave={saveFilter}
          onReset={vm.resetFilter}
        />
        <Button
          className={styles.manage}
          type="button"
          aria-haspopup="dialog"
          onClick={() => {
            vm.toggleFiltering();
            vm.toggleManaging();
          }}
        >
          Manage calendars
        </Button>
      </Modal>
      <Modal
        open={vm.isManaging}
        title="Manage calendars"
        size="wide"
        onClose={vm.toggleManaging}
      >
        <CalendarSubscriptionsBoundary fallback={<CalendarManagerFallback />}>
          <CalendarManager />
        </CalendarSubscriptionsBoundary>
      </Modal>
      <HouseholdResourceProvider resource={calendarEvents} args={vm.range}>
        <EventOverlays
          vm={vm}
          timeZone={vm.timeZone}
          calendars={vm.calendars}
          members={vm.members}
        />
        <ViewTransition
          name="calendar-body"
          default="none"
          update={bodyTransition}
        >
          <Swipable
            disabled={!vm.compact}
            page={vm.start}
            transitionPages={vm.animatesViews}
            onSwipeLeft={vm.next}
            onSwipeRight={vm.previous}
          >
            {vm.list ? (
              <CalendarEventsBoundary
                fallback={
                  <AgendaViewFallback
                    start={vm.start}
                    days={vm.days}
                    timeZone={vm.timeZone}
                  />
                }
              >
                <AgendaView
                  timeZone={vm.timeZone}
                  start={vm.start}
                  days={vm.days}
                  focus={vm.date}
                  transitionDays={vm.animatesViews}
                  calendars={vm.calendars}
                  hiddenCalendarIds={vm.hiddenCalendarIds}
                  onSelect={vm.openSummary}
                />
              </CalendarEventsBoundary>
            ) : vm.month ? (
              <CalendarEventsBoundary
                fallback={
                  <MonthViewFallback days={vm.days} compact={vm.compact} />
                }
              >
                <MonthView
                  timeZone={vm.timeZone}
                  start={vm.start}
                  days={vm.days}
                  selectedDate={vm.selectedMonthDate}
                  onChooseDate={vm.showMonth}
                  month={vm.month}
                  label={vm.rangeLabel}
                  calendars={vm.calendars}
                  hiddenCalendarIds={vm.hiddenCalendarIds}
                  onSelect={vm.openSummary}
                  onCreate={(date, anchor) => vm.openQuickCreate(date, anchor)}
                  onShowDay={vm.showDay}
                  transitionDays={vm.animatesViews}
                />
              </CalendarEventsBoundary>
            ) : (
              <CalendarEventsBoundary
                fallback={<TimeGridFallback days={vm.days} />}
              >
                <TimeGrid
                  key={vm.animatesViews ? "timeline" : vm.view}
                  transitionDays={vm.animatesViews}
                  timeZone={vm.timeZone}
                  start={vm.start}
                  days={vm.days}
                  calendars={vm.calendars}
                  hiddenCalendarIds={vm.hiddenCalendarIds}
                  onSelect={vm.openSummary}
                  onCreate={(date, time, anchor) =>
                    vm.openQuickCreate(date, anchor, time)
                  }
                  onShowDay={vm.showDay}
                />
              </CalendarEventsBoundary>
            )}
          </Swipable>
        </ViewTransition>
      </HouseholdResourceProvider>
    </>
  );
}

export function Calendar() {
  return (
    <PageCard className={styles.card} title="Calendar">
      <CalendarBoundary
        fallback={<CalendarLoadingFallback />}
        householdFallback={<AgendaViewFallback />}
      >
        <CalendarWorkspace />
      </CalendarBoundary>
    </PageCard>
  );
}
