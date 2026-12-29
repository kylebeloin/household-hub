import { useTheme } from "../../../contexts/theme";
import { Temporal } from "../../../utils/time";
import { agendaHeading, agendaWeek } from "../../../view-models/calendar";
import { LoadingRegion, Skeleton } from "../../loading";
import { AgendaHeading, AgendaItem, AgendaWeek } from "./index";
import styles from "./styles.module.css";

interface IAgendaViewFallbackProps {
  start?: string;
  days?: number;
  timeZone?: string;
}

const placeholderDays = [2, 1, 2];

export function AgendaViewFallback({
  start,
  days,
  timeZone,
}: IAgendaViewFallbackProps = {}) {
  const first = start ? Temporal.PlainDate.from(start) : null;
  const aurora = useTheme().family === "aurora";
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
      {first ? (
        <AgendaWeek week={agendaWeek(first)} />
      ) : (
        aurora && (
          <div className={styles.week}>
            {Array.from({ length: 7 }, (_, index) => (
              <span key={index} className={styles.weekDay}>
                <Skeleton width="1rem" />
                <Skeleton shape="circle" width="2rem" />
              </span>
            ))}
          </div>
        )
      )}
      <ol className={styles.days}>
        {ranges.map((day) => (
          <li className={styles.day} key={day.date}>
            {day.heading ? (
              <AgendaHeading {...day.heading} />
            ) : (
              <h3 className={styles.dayHeading}>
                <Skeleton width="5rem" />
              </h3>
            )}
            <ul className={styles.items}>
              {Array.from({ length: day.rows }, (_, index) => (
                <AgendaItem key={`${day.date}-${index}`} />
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </LoadingRegion>
  );
}
