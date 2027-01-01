import { EditScope } from "../../../view-models/calendar";
import { SegmentedControl } from "../../forms/SegmentedControl";

const options = [
  { value: EditScope.This, label: "This", accessibleLabel: "This event" },
  {
    value: EditScope.Following,
    label: "This + later",
    accessibleLabel: "This + later: this and following events",
  },
  { value: EditScope.All, label: "All", accessibleLabel: "All events" },
] as const;

interface IEventScopeProps {
  label: string;
  value: EditScope;
  onChange: (value: EditScope) => void;
}

export function EventScope({ label, value, onChange }: IEventScopeProps) {
  return (
    <SegmentedControl
      label={label}
      options={options}
      value={value}
      onChange={onChange}
    />
  );
}
