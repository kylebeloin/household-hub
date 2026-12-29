import type { ReactNode } from "react";

/** Stroke icons on a 24-unit grid; they fill their box and take `currentColor`. */
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function HomeIcon() {
  return (
    <Icon>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9v12h14V9" />
      <path d="M10 21v-6h4v6" />
    </Icon>
  );
}

export function CalendarIcon() {
  return (
    <Icon>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </Icon>
  );
}

export function TodayIcon() {
  return (
    <Icon>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
      <circle cx="12" cy="15.5" r="1.5" fill="currentColor" />
    </Icon>
  );
}

export function TodoIcon() {
  return (
    <Icon>
      <path d="m4 6.5 1.5 1.5L8 5.5M4 12.5 5.5 14 8 11.5M4 18.5 5.5 20 8 17.5" />
      <path d="M11 7h9M11 13h9M11 19h9" />
    </Icon>
  );
}

export function ChoreIcon() {
  return (
    <Icon>
      <path d="m17 2 4 4-4 4" />
      <path d="M3 11V9a3 3 0 0 1 3-3h15" />
      <path d="m7 22-4-4 4-4" />
      <path d="M21 13v2a3 3 0 0 1-3 3H3" />
    </Icon>
  );
}

export function GroceryIcon() {
  return (
    <Icon>
      <circle cx="9" cy="20" r="1.5" />
      <circle cx="18" cy="20" r="1.5" />
      <path d="M2 3h3l2.5 12h12L22 7H6" />
    </Icon>
  );
}

export function PlusIcon() {
  return (
    <Icon>
      <path d="M12 5v14M5 12h14" />
    </Icon>
  );
}

export function EditIcon() {
  return (
    <Icon>
      <path d="M4 20h4L19 9a2.83 2.83 0 0 0-4-4L4 16v4Z" />
      <path d="m13.5 6.5 4 4" />
    </Icon>
  );
}

export function MoreIcon() {
  return (
    <Icon>
      <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3" />
    </Icon>
  );
}

export function TagIcon() {
  return (
    <Icon>
      <path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z" />
      <path d="M7.5 7.5h.01" strokeWidth="3" />
    </Icon>
  );
}

export function TrashIcon() {
  return (
    <Icon>
      <path d="M4 7h16M10 11v6M14 11v6" />
      <path d="M6 7l1 13h10l1-13M9 7V4h6v3" />
    </Icon>
  );
}

export function LockIcon() {
  return (
    <Icon>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </Icon>
  );
}

export function SearchIcon() {
  return (
    <Icon>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </Icon>
  );
}

export function SettingsIcon() {
  return (
    <Icon>
      <path d="M10.5 2h3L14 5l1.5.6L18 3.9 20.1 6l-1.7 2.5.6 1.5 3 .5v3l-3 .5-.6 1.5 1.7 2.5-2.1 2.1-2.5-1.7-1.5.6-.5 3h-3l-.5-3-1.5-.6L6 20.1 3.9 18l1.7-2.5L5 14l-3-.5v-3l3-.5.6-1.5L3.9 6 6 3.9l2.5 1.7L10 5Z" />
      <circle cx="12" cy="12" r="3" />
    </Icon>
  );
}

export function ChevronLeftIcon() {
  return (
    <Icon>
      <path d="m15 18-6-6 6-6" />
    </Icon>
  );
}

export function ChevronRightIcon() {
  return (
    <Icon>
      <path d="m9 18 6-6-6-6" />
    </Icon>
  );
}

export function LayersIcon() {
  return (
    <Icon>
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="m3 13 9 5 9-5" />
    </Icon>
  );
}

export function FilterIcon() {
  return (
    <Icon>
      <path d="M3 6h18M6 12h12M9 18h6" />
    </Icon>
  );
}

export function RepeatIcon() {
  return (
    <Icon>
      <path d="M3 11V9a3 3 0 0 1 3-3h14m-4-4 4 4-4 4M21 13v2a3 3 0 0 1-3 3H4m4 4-4-4 4-4" />
    </Icon>
  );
}

export function UsersIcon() {
  return (
    <Icon>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
      <path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6" />
    </Icon>
  );
}

export function CheckIcon() {
  return (
    <Icon>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </Icon>
  );
}

/** Skip: an arrow arcing over to the right. */
export function SkipIcon() {
  return (
    <Icon>
      <path d="M4 16a8 8 0 0 1 14.5-4.5" />
      <path d="M19.5 6.5v5h-5" />
    </Icon>
  );
}

export function StarIcon() {
  return (
    <Icon>
      <path
        d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"
        fill="currentColor"
      />
    </Icon>
  );
}

export function ExpandIcon() {
  return (
    <Icon>
      <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
    </Icon>
  );
}

export function ShrinkIcon() {
  return (
    <Icon>
      <path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" />
    </Icon>
  );
}

export function ExitIcon() {
  return (
    <Icon>
      <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
      <path d="m9 8-4 4 4 4M5 12h10" />
    </Icon>
  );
}

/** A bound calendar page with a solid header; `children` draw on the page below it. */
function CalendarPage({ children }: { children: ReactNode }) {
  return (
    <Icon>
      <rect x="3" y="4" width="18" height="17" rx="2" />
      <path d="M3 9V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3Z" fill="currentColor" />
      <path d="M8 2v4M16 2v4" />
      {children}
    </Icon>
  );
}

export function MonthViewIcon() {
  return (
    <CalendarPage>
      <g fill="currentColor" stroke="none">
        {[12.5, 15.5, 18.5].flatMap((cy) =>
          [7, 10.33, 13.67, 17].map((cx) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1" />
          )),
        )}
      </g>
    </CalendarPage>
  );
}

export function WeekViewIcon() {
  return (
    <CalendarPage>
      <path
        d="M6.5 12v6M8.33 12v6M10.17 12v6M12 12v6M13.83 12v6M15.67 12v6M17.5 12v6"
        strokeWidth="1.25"
      />
    </CalendarPage>
  );
}

export function ThreeDayViewIcon() {
  return (
    <CalendarPage>
      <path d="M7 12v6M12 12v6M17 12v6" strokeWidth="2.5" />
    </CalendarPage>
  );
}

/** The day view, showing today's date like a desk calendar. */
export function DayViewIcon({ day }: { day: number }) {
  return (
    <CalendarPage>
      <text
        x="12"
        y="18.5"
        fill="currentColor"
        stroke="none"
        fontSize="9"
        fontWeight="700"
        textAnchor="middle"
      >
        {day}
      </text>
    </CalendarPage>
  );
}

export function AgendaViewIcon() {
  return (
    <CalendarPage>
      <path d="M10 12.5h7M10 15.5h7M10 18.5h7" strokeWidth="1.5" />
      <g fill="currentColor" stroke="none">
        <circle cx="7" cy="12.5" r="1" />
        <circle cx="7" cy="15.5" r="1" />
        <circle cx="7" cy="18.5" r="1" />
      </g>
    </CalendarPage>
  );
}
