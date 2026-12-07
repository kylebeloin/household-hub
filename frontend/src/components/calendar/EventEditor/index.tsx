import { useId } from "react";
import type { ICalendar, IHouseholdMember } from "../../../models";
import {
  useEventFormViewModel,
  type EventEditorState,
} from "../../../view-models/calendar";
import { EventForm } from "../EventForm";
import styles from "./styles.module.css";

interface IEventEditorProps {
  editor: Exclude<EventEditorState, { mode: "closed" }>;
  timeZone: string;
  calendars: ICalendar[];
  members: IHouseholdMember[];
  onClose: () => void;
}

/** Creates an event or edits the selected occurrence. Mount keyed by what it edits. */
export function EventEditor({
  editor,
  timeZone,
  calendars,
  members,
  onClose,
}: IEventEditorProps) {
  const id = useId();
  const vm = useEventFormViewModel({ editor, timeZone, calendars });
  return (
    <section className={styles.editor} aria-labelledby={id}>
      <h2 className={styles.heading} id={id}>
        {vm.isNew ? "New event" : "Edit event"}
      </h2>
      {vm.readOnly ? (
        <>
          <p>This event is on a read-only calendar.</p>
          <button className={styles.button} type="button" onClick={onClose}>
            Close
          </button>
        </>
      ) : vm.writableCalendars.length ? (
        <EventForm vm={vm} members={members} onClose={onClose} />
      ) : (
        <>
          <p>There is no calendar you can add events to.</p>
          <button className={styles.button} type="button" onClick={onClose}>
            Close
          </button>
        </>
      )}
    </section>
  );
}
