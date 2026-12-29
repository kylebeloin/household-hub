import { calendarEvents } from "../../../contexts/calendar";
import { HouseholdResourceProvider } from "../../../contexts/household";
import { useTheme } from "../../../contexts/theme";
import {
  CalendarView,
  useCalendarViewModel,
} from "../../../view-models/calendar";
import { AddButton } from "../../actions/AddButton";
import { Button } from "../../actions/Button";
import { IconButton } from "../../actions/IconButton";
import { PageCard } from "../../content/PageCard";
import { FilterIcon, LayersIcon } from "../../icons";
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
import { CalendarViewPicker } from "../CalendarViewPicker";
import { EventOverlays } from "../EventOverlays";
import { MonthView } from "../MonthView";
import { MonthViewFallback } from "../MonthView/Fallback";
import { TimeGrid } from "../TimeGrid";
import { TimeGridFallback } from "../TimeGrid/Fallback";
import { CalendarFallback } from "./Fallback";
import { CalendarLoadingFallback } from "./LoadingFallback";
import styles from "./styles.module.css";

function CalendarWorkspace() {
  const aurora = useTheme().family === "aurora";
  const vm = useCalendarViewModel(aurora);
  const filterInDialog = aurora || vm.compact;
  const notifyError = useNotifyError();

  async function saveFilter() {
    const message = await vm.saveFilter();
    if (message) notifyError("calendar-visibility-failed", message);
  }

  const filter = (
    <CalendarFilter
      calendars={vm.calendars}
      changed={vm.isFilterChanged}
      saving={vm.isSavingFilter}
      onToggle={vm.toggleCalendar}
      onSave={saveFilter}
      onReset={vm.resetFilter}
    />
  );
  const shownCount = vm.calendars.filter((calendar) => calendar.visible).length;
  const manageButton = (
    <Button
      className={styles.manage}
      type="button"
      aria-haspopup="dialog"
      aria-expanded={vm.isManaging}
      onClick={() => {
        if (vm.isFiltering) vm.toggleFiltering();
        vm.toggleManaging();
      }}
    >
      Manage calendars
    </Button>
  );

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
          <IconButton
            variant={aurora ? "quiet" : undefined}
            label={`${aurora ? "Filter calendars" : "View and calendars"}, ${shownCount} of ${vm.calendars.length} shown${vm.isFilterChanged ? ", unsaved" : ""}`}
            aria-haspopup="dialog"
            aria-expanded={vm.isFiltering}
            onClick={vm.toggleFiltering}
          >
            {aurora ? <FilterIcon /> : <LayersIcon />}
            {vm.isFilterChanged && <span className={styles.unsaved} />}
          </IconButton>
        )}
      </CalendarToolbar>
      <AddButton label="New event" onClick={vm.openCreate} />
      {!filterInDialog && (
        <div className={styles.controls}>
          {filter}
          {manageButton}
        </div>
      )}
      <Modal
        open={filterInDialog && vm.isFiltering}
        title={aurora ? "Filter calendars" : "View"}
        onClose={vm.toggleFiltering}
      >
        {!aurora && (
          <CalendarViewPicker
            view={vm.view}
            compact
            todayDay={vm.todayDay}
            onChange={(view) => {
              vm.setView(view);
              vm.toggleFiltering();
            }}
          />
        )}
        {filter}
        {manageButton}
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
        <Swipable
          disabled={!vm.compact}
          page={vm.start}
          onSwipeLeft={vm.next}
          onSwipeRight={vm.previous}
        >
          {vm.month ? (
            <CalendarEventsBoundary fallback={<MonthViewFallback />}>
              <MonthView
                timeZone={vm.timeZone}
                start={vm.start}
                month={vm.month}
                label={vm.rangeLabel}
                calendars={vm.calendars}
                hiddenCalendarIds={vm.hiddenCalendarIds}
                onSelect={vm.openSummary}
                onCreate={(date, anchor) => vm.openQuickCreate(date, anchor)}
                onShowDay={vm.showDay}
              />
            </CalendarEventsBoundary>
          ) : vm.view === CalendarView.Week || vm.view === CalendarView.Day ? (
            <CalendarEventsBoundary
              fallback={
                <TimeGridFallback
                  days={vm.days}
                  start={vm.start}
                  isToday={vm.isToday}
                />
              }
            >
              <TimeGrid
                key={aurora ? vm.view : undefined}
                timeZone={vm.timeZone}
                start={vm.start}
                days={vm.days}
                calendars={vm.calendars}
                hiddenCalendarIds={vm.hiddenCalendarIds}
                onSelect={vm.openSummary}
                onCreate={(date, time, anchor) =>
                  vm.openQuickCreate(date, anchor, time)
                }
                onShowDay={
                  aurora || vm.view === CalendarView.Week
                    ? vm.showDay
                    : undefined
                }
              />
            </CalendarEventsBoundary>
          ) : (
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
                onChooseDate={vm.showAgenda}
                calendars={vm.calendars}
                hiddenCalendarIds={vm.hiddenCalendarIds}
                onSelect={vm.openSummary}
              />
            </CalendarEventsBoundary>
          )}
        </Swipable>
      </HouseholdResourceProvider>
    </>
  );
}

export function Calendar() {
  return (
    <PageCard className={styles.card} title="Calendar">
      <CalendarBoundary
        fallback={<CalendarLoadingFallback />}
        householdFallback={<CalendarFallback />}
      >
        <CalendarWorkspace />
      </CalendarBoundary>
    </PageCard>
  );
}
