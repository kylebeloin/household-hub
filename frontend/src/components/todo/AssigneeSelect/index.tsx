import { useId } from "react";
import type { IHouseholdMember } from "../../../models";
import styles from "./styles.module.css";

interface IAssigneeSelectProps {
  members: IHouseholdMember[];
  value: string | null;
  onChange: (value: string | null) => void;
  disabled?: boolean;
  label?: string;
}

export function AssigneeSelect({
  members,
  value,
  onChange,
  disabled,
  label = "Assignee",
}: IAssigneeSelectProps) {
  const id = useId();
  const missingMember = value && !members.some((member) => member.id === value);
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <select
        className={styles.select}
        id={id}
        value={value ?? ""}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value || null)}
      >
        <option value="">Unassigned</option>
        {missingMember && <option value={value}>Former member</option>}
        {members.map((member) => (
          <option key={member.id} value={member.id}>
            {member.displayName}
          </option>
        ))}
      </select>
    </div>
  );
}
