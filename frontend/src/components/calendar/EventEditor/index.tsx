import type {
  CalendarEventOccurrence,
  ICalendar,
  IHouseholdMember,
} from "../../../models";
import {
  useEventFormViewModel,
  type EventEditorState,
} from "../../../view-models/calendar";
import { EventForm } from "../EventForm";
import styles from "./styles.module.css";

interface IEventEditorProps {
  editor: Extract<EventEditorState, { mode: "create" } | { mode: "edit" }>;
  timeZone: string;
  calendars: ICalendar[];
  members: IHouseholdMember[];
  onClose: () => void;
  onDelete: (occurrence: CalendarEventOccurrence) => void;
}

/** The full event form, shown in a modal. Mount keyed by what it edits. */
export function EventEditor({
  editor,
  timeZone,
  calendars,
  members,
  onClose,
  onDelete,
}: IEventEditorProps) {
  const vm = useEventFormViewModel({ editor, timeZone, calendars });
  const { occurrence } = vm;
  if (vm.readOnly || !vm.writableCalendars.length)
    return (
      <>
        <p>
          {vm.readOnly
            ? "This event is on a read-only calendar."
            : "There is no calendar you can add events to."}
        </p>
        <button className={styles.button} type="button" onClick={onClose}>
          Close
        </button>
      </>
    );
  return (
    <EventForm
      vm={vm}
      members={members}
      onClose={onClose}
      onDelete={occurrence ? () => onDelete(occurrence) : undefined}
    />
  );
}
