import type { IHouseholdMember } from "../../../models";
import { Button } from "../../actions/Button";
import { MemberChip } from "../../user/MemberChip";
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
  label = "For",
}: IAssigneeSelectProps) {
  const missingMember = value && !members.some((member) => member.id === value);
  return (
    <fieldset className={styles.group} disabled={disabled}>
      <legend className={styles.hidden}>{label}</legend>
      <div className={styles.field}>
        <span className={styles.label} aria-hidden="true">
          For
        </span>
        <div className={styles.choices}>
          {missingMember && (
            <Button
              type="button"
              compact
              variant="plain"
              onClick={() => onChange(null)}
            >
              Former member ×
            </Button>
          )}
          {members.map((member) => (
            <MemberChip
              key={member.id}
              member={member}
              checked={value === member.id}
              onChange={(checked) => onChange(checked ? member.id : null)}
            />
          ))}
        </div>
      </div>
    </fieldset>
  );
}
