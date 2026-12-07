import styles from "./styles.module.css";

interface ICalendarToolbarProps {
  label: string;
  isToday: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
  onCreate: () => void;
  createDisabled: boolean;
}

export function CalendarToolbar({
  label,
  isToday,
  onPrevious,
  onNext,
  onToday,
  onCreate,
  createDisabled,
}: ICalendarToolbarProps) {
  return (
    <div className={styles.toolbar}>
      <nav className={styles.nav} aria-label="Calendar dates">
        <button
          className={styles.button}
          type="button"
          onClick={onPrevious}
          aria-label="Previous two weeks"
        >
          ‹
        </button>
        <button
          className={styles.button}
          type="button"
          onClick={onToday}
          disabled={isToday}
        >
          Today
        </button>
        <button
          className={styles.button}
          type="button"
          onClick={onNext}
          aria-label="Next two weeks"
        >
          ›
        </button>
      </nav>
      <p className={styles.label} aria-live="polite">
        {label}
      </p>
      <button
        className={styles.primary}
        type="button"
        onClick={onCreate}
        disabled={createDisabled}
      >
        New event
      </button>
    </div>
  );
}
