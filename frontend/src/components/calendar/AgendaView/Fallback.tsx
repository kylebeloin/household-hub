import { Temporal } from "../../../utils/time";
import { agendaHeading } from "../../../view-models/calendar";
import { LoadingRegion, Skeleton } from "../../loading";
import { AgendaHeading, AgendaItem } from "./index";
import styles from "./styles.module.css";

interface IAgendaViewFallbackProps {
  start?: string;
  days?: number;
  timeZone?: string;
}

const placeholderDays = [2, 1, 2];

export function AgendaDayFallback({
  heading,
  rows,
}: {
  heading?: ReturnType<typeof agendaHeading> | null;
  rows: number;
}) {
  return (
    <>
      {heading ? (
        <AgendaHeading {...heading} />
      ) : (
        <h3 className={styles.dayHeading}>
          <Skeleton width="5rem" />
        </h3>
      )}
      <ul className={styles.items}>
        {Array.from({ length: rows }, (_, index) => (
          <AgendaItem key={index} />
        ))}
      </ul>
    </>
  );
}

export function AgendaViewFallback({
  start,
  days,
  timeZone,
}: IAgendaViewFallbackProps = {}) {
  const first = start ? Temporal.PlainDate.from(start) : null;
  const today = timeZone ? Temporal.Now.plainDateISO(timeZone) : null;
  const hasRange = Boolean(first && days && today);
  const ranges =
    first && days && today
      ? Array.from({ length: days }, (_, index) => {
          const date = first.add({ days: index });
          return {
            date: date.toString(),
            heading: agendaHeading(date, today),
            rows: 1,
          };
        })
      : placeholderDays.map((rows, index) => ({
          date: `placeholder-${index}`,
          heading: null,
          rows,
        }));

  return (
    <LoadingRegion label="Loading events" ariaHidden={!hasRange}>
      <ol className={styles.days}>
        {ranges.map((day) => (
          <li className={styles.day} key={day.date}>
            <AgendaDayFallback heading={day.heading} rows={day.rows} />
          </li>
        ))}
      </ol>
    </LoadingRegion>
  );
}
