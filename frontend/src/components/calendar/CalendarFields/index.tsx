import { useId } from "react";
import type { IHouseholdMember } from "../../../models";
import { FormGroup, FormRow } from "../../forms/FormGroup";
import { TitleField } from "../../forms/TextField";
import type { ICalendarFormInputs } from "./ICalendarFormInputs";
import styles from "./styles.module.css";

export type { ICalendarFormInputs } from "./ICalendarFormInputs";

interface ICalendarFieldsProps {
  values: ICalendarFormInputs;
  set: <K extends keyof ICalendarFormInputs>(
    name: K,
    value: ICalendarFormInputs[K],
  ) => void;
  members: IHouseholdMember[];
}

/** Name, colour and owner of a calendar; shared by the add and edit forms. */
export function CalendarFields({ values, set, members }: ICalendarFieldsProps) {
  const id = useId();
  const missingOwner =
    values.ownerUserId &&
    !members.some((member) => member.id === values.ownerUserId);
  return (
    <>
      <TitleField
        label="Name"
        required
        maxLength={100}
        value={values.name}
        onChange={(event) => set("name", event.target.value)}
      />
      <FormGroup>
        <FormRow>
          <div className={styles.field}>
            <label className={styles.label} htmlFor={`${id}-color`}>
              Colour
            </label>
            <input
              className={styles.color}
              id={`${id}-color`}
              type="color"
              value={values.color}
              onChange={(event) => set("color", event.target.value)}
            />
          </div>
        </FormRow>
        <FormRow>
          <div className={styles.field}>
            <label className={styles.label} htmlFor={`${id}-owner`}>
              Belongs to
            </label>
            <select
              className={styles.select}
              id={`${id}-owner`}
              value={values.ownerUserId ?? ""}
              onChange={(event) =>
                set("ownerUserId", event.target.value || null)
              }
            >
              <option value="">Shared</option>
              {missingOwner && (
                <option value={values.ownerUserId ?? ""}>Former member</option>
              )}
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.displayName}
                </option>
              ))}
            </select>
          </div>
        </FormRow>
      </FormGroup>
    </>
  );
}
