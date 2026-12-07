import { useId } from "react";
import { CalendarEventsProvider } from "../../../contexts/calendar";
import {
  CalendarView,
  useCalendarViewModel,
  type EventEditorState,
} from "../../../view-models/calendar";
import { useNotifyError } from "../../notifications";
import { AgendaView } from "../AgendaView";
import { AgendaViewFallback } from "../AgendaView/Fallback";
import { CalendarBoundary } from "../CalendarBoundary";
import { CalendarEventsBoundary } from "../CalendarEventsBoundary";
import { CalendarFilter } from "../CalendarFilter";
import { CalendarManager } from "../CalendarManager";
import { CalendarToolbar } from "../CalendarToolbar";
import { EventEditor } from "../EventEditor";
import { MonthView } from "../MonthView";
import { MonthViewFallback } from "../MonthView/Fallback";
import { TimeGrid } from "../TimeGrid";
import { TimeGridFallback } from "../TimeGrid/Fallback";
import { CalendarFallback } from "./Fallback";
import styles from "./styles.module.css";

function editorKey(editor: EventEditorState): string {
  if (editor.mode === "edit")
    return `${editor.occurrence.id}/${editor.occurrence.originalStart}`;
  return editor.mode === "create" ? `new/${editor.date}` : "closed";
}

function CalendarWorkspace() {
  const vm = useCalendarViewModel();
  const notifyError = useNotifyError();

  async function saveFilter() {
    const message = await vm.saveFilter();
    if (message) notifyError("calendar-visibility-failed", message);
  }

  return (
    <>
      <CalendarToolbar
        label={vm.rangeLabel}
        stepLabel={vm.stepLabel}
        isToday={vm.isToday}
        view={vm.view}
        onViewChange={vm.setView}
        onPrevious={vm.previous}
        onNext={vm.next}
        onToday={vm.goToToday}
        onCreate={vm.openCreate}
        createDisabled={vm.editor.mode !== "closed"}
      />
      <CalendarFilter
        calendars={vm.calendars}
        changed={vm.isFilterChanged}
        saving={vm.isSavingFilter}
        onToggle={vm.toggleCalendar}
        onSave={saveFilter}
        onReset={vm.resetFilter}
      />
      <button
        className={styles.manage}
        type="button"
        aria-expanded={vm.isManaging}
        onClick={vm.toggleManaging}
      >
        Manage calendars
      </button>
      {vm.isManaging && <CalendarManager onClose={vm.toggleManaging} />}
      <CalendarEventsProvider range={vm.range}>
        {vm.editor.mode !== "closed" && (
          <EventEditor
            key={editorKey(vm.editor)}
            editor={vm.editor}
            timeZone={vm.timeZone}
            calendars={vm.calendars}
            members={vm.members}
            onClose={vm.closeEditor}
          />
        )}
        <div
          className={vm.isChangingRange ? styles.pending : undefined}
          aria-busy={vm.isChangingRange}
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
                onSelect={vm.openEdit}
                onCreate={vm.openCreateOn}
                onShowDay={vm.showDay}
              />
            </CalendarEventsBoundary>
          ) : vm.view === CalendarView.Week || vm.view === CalendarView.Day ? (
            <CalendarEventsBoundary
              fallback={<TimeGridFallback days={vm.days} />}
            >
              <TimeGrid
                timeZone={vm.timeZone}
                start={vm.start}
                days={vm.days}
                calendars={vm.calendars}
                hiddenCalendarIds={vm.hiddenCalendarIds}
                onSelect={vm.openEdit}
                onCreate={vm.openCreateOn}
                onShowDay={
                  vm.view === CalendarView.Week ? vm.showDay : undefined
                }
              />
            </CalendarEventsBoundary>
          ) : (
            <CalendarEventsBoundary fallback={<AgendaViewFallback />}>
              <AgendaView
                timeZone={vm.timeZone}
                start={vm.start}
                days={vm.days}
                calendars={vm.calendars}
                hiddenCalendarIds={vm.hiddenCalendarIds}
                onSelect={vm.openEdit}
              />
            </CalendarEventsBoundary>
          )}
        </div>
      </CalendarEventsProvider>
    </>
  );
}

export function Calendar() {
  const id = useId();
  return (
    <section className={styles.card} aria-labelledby={id}>
      <h1 className={styles.heading} id={id}>
        Calendar
      </h1>
      <CalendarBoundary fallback={<CalendarFallback />}>
        <CalendarWorkspace />
      </CalendarBoundary>
    </section>
  );
}
