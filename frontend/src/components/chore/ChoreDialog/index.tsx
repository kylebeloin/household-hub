import { useId } from "react";
import {
  ChoreAssignment,
  ChoreSchedule,
  type IHouseholdMember,
} from "../../../models";
import type { RepeatOption } from "../../../view-models/calendar";
import type { IChoreDraft } from "../../../view-models/chore";
import { useFormInput } from "../../../view-models/useFormInput";
import { RecurrenceFields } from "../../calendar/RecurrenceFields";
import { Form, type IFormMessages } from "../../forms/Form";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField } from "../../forms/TextField";
import { Modal } from "../../overlays";
import styles from "./styles.module.css";

const messages: IFormMessages = {
  failed: {
    key: "chore-save-failed",
    message: "Unable to save this chore. Please try again.",
  },
  stale: {
    key: "chore-household-changed",
    message: "Your household changed, so this chore was not saved.",
  },
};

const scheduleLabels: Record<ChoreSchedule, string> = {
  [ChoreSchedule.Fixed]: "On a schedule",
  [ChoreSchedule.AfterCompletion]: "Some days after it's done",
  [ChoreSchedule.Once]: "Just once",
};

interface IChoreFormProps {
  initial: IChoreDraft;
  members: IHouseholdMember[];
  repeatChoices: (
    draft: IChoreDraft,
  ) => { value: RepeatOption; label: string }[];
  /** Resolves to a validation message, or `null` once saved; throws on failure. */
  onSave: (draft: IChoreDraft) => Promise<string | null>;
  onDone: () => void;
}

function ChoreForm({
  initial,
  members,
  repeatChoices,
  onSave,
  onDone,
}: IChoreFormProps) {
  const id = useId();
  const { values, bind, set, patch } = useFormInput<IChoreDraft>(initial);
  const rotating = values.assignment === ChoreAssignment.Rotate;

  function toggleTurn(memberId: string, checked: boolean) {
    set(
      "rotationUserIds",
      checked
        ? [...values.rotationUserIds, memberId]
        : values.rotationUserIds.filter((userId) => userId !== memberId),
    );
  }

  return (
    <Form
      action={async () => {
        const error = await onSave(values);
        return error ? { error } : undefined;
      }}
      messages={messages}
      onSuccess={onDone}
      onStale={onDone}
    >
      <TextField label="Chore" required maxLength={200} {...bind("title")} />

      <fieldset className={styles.group}>
        <legend className={styles.legend}>When</legend>
        <div className={styles.choices}>
          {Object.values(ChoreSchedule).map((schedule) => (
            <label className={styles.choice} key={schedule}>
              <input
                type="radio"
                name={`${id}-schedule`}
                checked={values.schedule === schedule}
                onChange={() => set("schedule", schedule)}
              />
              {scheduleLabels[schedule]}
            </label>
          ))}
        </div>
        <TextField
          label={values.schedule === ChoreSchedule.Once ? "On" : "Starting"}
          type="date"
          required
          {...bind("startsOn")}
        />
        {values.schedule === ChoreSchedule.AfterCompletion && (
          <TextField
            label="Days after it's done"
            type="number"
            min={1}
            max={365}
            inputMode="numeric"
            required
            {...bind("intervalDays")}
          />
        )}
      </fieldset>
      {values.schedule === ChoreSchedule.Fixed && (
        <RecurrenceFields
          values={values}
          patch={patch}
          choices={repeatChoices(values)}
          disabled={false}
        />
      )}

      <fieldset className={styles.group}>
        <legend className={styles.legend}>Who</legend>
        <div className={styles.choices}>
          <label className={styles.choice}>
            <input
              type="radio"
              name={`${id}-assignment`}
              checked={!rotating}
              onChange={() => set("assignment", ChoreAssignment.Fixed)}
            />
            One person
          </label>
          <label className={styles.choice}>
            <input
              type="radio"
              name={`${id}-assignment`}
              checked={rotating}
              onChange={() => set("assignment", ChoreAssignment.Rotate)}
            />
            Take turns
          </label>
        </div>
        {rotating ? (
          <div className={styles.choices}>
            {members.map((member) => {
              const turn = values.rotationUserIds.indexOf(member.id);
              return (
                <label className={styles.choice} key={member.id}>
                  <input
                    type="checkbox"
                    checked={turn >= 0}
                    onChange={(event) =>
                      toggleTurn(member.id, event.target.checked)
                    }
                  />
                  {member.displayName}
                  {turn >= 0 && (
                    <span className={styles.note}>#{turn + 1}</span>
                  )}
                </label>
              );
            })}
          </div>
        ) : (
          <select
            className={styles.control}
            aria-label="Assigned to"
            value={values.assigneeUserId ?? ""}
            onChange={(event) =>
              set("assigneeUserId", event.target.value || null)
            }
          >
            <option value="">Anyone</option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.displayName}
              </option>
            ))}
          </select>
        )}
        {rotating && (
          <p className={styles.note}>Turns follow the order you tick names.</p>
        )}
      </fieldset>

      <TextField
        label="Points"
        type="number"
        min={0}
        max={1000}
        inputMode="numeric"
        {...bind("points")}
      />
      <FormMessages />
      <SubmitButton label="Save chore" pendingLabel="Saving…" />
    </Form>
  );
}

interface IChoreDialogProps extends IChoreFormProps {
  open: boolean;
  title: string;
}

/** Creates or edits a chore. */
export function ChoreDialog({ open, title, ...formProps }: IChoreDialogProps) {
  return (
    <Modal open={open} onClose={formProps.onDone} title={title} size="wide">
      <ChoreForm {...formProps} />
    </Modal>
  );
}
