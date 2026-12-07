import type { ICalendar, IHouseholdMember } from "../../../models";
import type { useCalendarViewModel } from "../../../view-models/calendar";
import { Modal } from "../../overlays/Modal";
import { Popover } from "../../overlays/Popover";
import { DeleteEventDialog } from "../DeleteEventDialog";
import { EventEditor } from "../EventEditor";
import { EventSummary } from "../EventSummary";
import { QuickCreate } from "../QuickCreate";

interface IEventOverlaysProps {
  vm: ReturnType<typeof useCalendarViewModel>;
  calendars: ICalendar[];
  members: IHouseholdMember[];
}

/** The one event overlay the page has open: summary, quick create, full form or delete. */
export function EventOverlays({ vm, calendars, members }: IEventOverlaysProps) {
  const { editor } = vm;
  const summary = editor.mode === "summary" ? editor : null;
  const quick = editor.mode === "quick" ? editor : null;
  const form =
    editor.mode === "create" || editor.mode === "edit" ? editor : null;

  return (
    <>
      <Popover
        open={!!summary}
        anchor={summary?.anchor ?? null}
        title={summary?.occurrence.title ?? ""}
        onClose={vm.closeEditor}
      >
        {summary && (
          <EventSummary
            occurrence={summary.occurrence}
            timeZone={vm.timeZone}
            calendars={calendars}
            members={members}
            onEdit={() => vm.openEdit(summary.occurrence)}
            onDelete={() => vm.openDelete(summary.occurrence)}
          />
        )}
      </Popover>
      <Popover
        open={!!quick}
        anchor={quick?.anchor ?? null}
        title="New event"
        onClose={vm.closeEditor}
      >
        {quick && (
          <QuickCreate
            key={`${quick.date}/${quick.time ?? ""}`}
            date={quick.date}
            time={quick.time}
            timeZone={vm.timeZone}
            calendars={vm.calendars}
            onClose={vm.closeEditor}
            onMoreOptions={(prefill) =>
              vm.moreOptions(quick.date, quick.time, prefill)
            }
          />
        )}
      </Popover>
      <Modal
        open={!!form}
        title={form?.mode === "edit" ? "Edit event" : "New event"}
        size="wide"
        onClose={vm.closeEditor}
      >
        {form && (
          <EventEditor
            editor={form}
            timeZone={vm.timeZone}
            calendars={calendars}
            members={members}
            onClose={vm.closeEditor}
            onDelete={vm.openDelete}
          />
        )}
      </Modal>
      {editor.mode === "delete" && (
        <DeleteEventDialog
          occurrence={editor.occurrence}
          onDone={vm.closeEditor}
          onCancel={vm.closeEditor}
        />
      )}
    </>
  );
}
