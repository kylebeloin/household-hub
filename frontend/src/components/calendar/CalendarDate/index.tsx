import styles from "./styles.module.css";

export function CalendarWeekday({ weekday }: { weekday: string }) {
  return <span className={styles.weekday}>{weekday}</span>;
}

interface ICalendarDateProps {
  day: number;
  isToday: boolean;
  selected?: boolean;
  weekday?: string;
  dots?: { key: string; color: string }[];
}

export function CalendarDate({
  day,
  isToday,
  selected = false,
  weekday,
  dots,
}: ICalendarDateProps) {
  return (
    <>
      {weekday && <CalendarWeekday weekday={weekday} />}
      <span
        className={styles.number}
        data-today={isToday}
        data-selected={selected}
      >
        {day}
      </span>
      {dots && dots.length > 0 && (
        <span className={styles.dots} aria-hidden="true">
          {dots.map(({ key, color }) => (
            <span
              className={styles.dot}
              key={key}
              style={{ backgroundColor: color }}
            />
          ))}
        </span>
      )}
    </>
  );
}
