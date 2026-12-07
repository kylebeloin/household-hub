import { useState } from "react";
import { useHouseholdStore } from "../../../contexts/household";
import type { IHousehold, IHouseholdInput } from "../../../models";
import { useFormInput } from "../../../view-models/useFormInput";
import { useHouseholdViewModel } from "../../../view-models/useHouseholdViewModel";
import {
  getBrowserTimeZone,
  INVALID_TIME_ZONE_MESSAGE,
  isValidTimeZone,
} from "../../../utils/timezone";
import { ResourceBoundary } from "../../errors/ResourceBoundary";
import { Form } from "../../forms/Form";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField } from "../../forms/TextField";
import { AddMemberForm } from "../AddMemberForm";
import {
  householdFormMessages,
  householdStaleMessage,
} from "../householdFormMessages";
import { MemberList } from "../MemberList";
import { HouseholdFallback } from "./Fallback";
import type { IHouseholdFormInputs } from "./IHouseholdFormInputs";
import { PageTitle } from "../../navigation/PageTitle";
import styles from "./styles.module.css";

interface IHouseholdFormProps {
  household?: IHousehold;
  onSave: (input: IHouseholdInput) => Promise<void>;
  onStale: () => void;
  disabled: boolean;
}

function HouseholdForm({
  household,
  onSave,
  onStale,
  disabled,
}: IHouseholdFormProps) {
  const { values, bind } = useFormInput<IHouseholdFormInputs>({
    name: household?.name ?? "",
    timezone: household?.timezone ?? getBrowserTimeZone(),
  });

  function validate() {
    const timezone = values.timezone.trim();
    if (!values.name.trim() || !timezone) return "Enter a name and time zone.";
    return isValidTimeZone(timezone) ? null : INVALID_TIME_ZONE_MESSAGE;
  }

  return (
    <Form
      action={() =>
        onSave({
          name: values.name.trim(),
          timezone: values.timezone.trim(),
        })
      }
      messages={householdFormMessages}
      validate={validate}
      onStale={onStale}
      disabled={disabled}
    >
      <TextField
        label="Household name"
        required
        maxLength={200}
        {...bind("name")}
      />
      <TextField
        label="Time zone"
        required
        help="Use an IANA time zone, for example Europe/London or UTC."
        {...bind("timezone")}
      />
      <FormMessages />
      <SubmitButton label={household ? "Save changes" : "Create household"} />
    </Form>
  );
}

interface IDeleteHouseholdProps {
  onDelete: () => Promise<void>;
  onStale: () => void;
  disabled: boolean;
}

function DeleteHousehold({
  onDelete,
  onStale,
  disabled,
}: IDeleteHouseholdProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <section className={styles.card} aria-labelledby="delete-heading">
      <h2 id="delete-heading">Delete household</h2>
      <p>Deleting the household removes its shared household data.</p>
      <Form
        action={onDelete}
        messages={householdFormMessages}
        onStale={() => {
          setConfirmDelete(false);
          onStale();
        }}
        disabled={disabled}
      >
        <label className={styles.confirm}>
          <input
            type="checkbox"
            checked={confirmDelete}
            onChange={(event) => setConfirmDelete(event.target.checked)}
          />
          I understand that this cannot be undone.
        </label>
        <FormMessages />
        <SubmitButton
          label="Delete household"
          pendingLabel="Deleting…"
          disabled={!confirmDelete}
        />
      </Form>
    </section>
  );
}

function HouseholdContent() {
  const vm = useHouseholdViewModel();
  const { household } = vm;
  const notice = vm.changed ? householdStaleMessage.message : vm.message;

  return (
    <>
      <p role="status" aria-live="polite">
        {notice}
      </p>
      {!household ? (
        <section className={styles.card} aria-labelledby="create-heading">
          <h2 id="create-heading">No household yet</h2>
          {vm.isAdmin ? (
            <HouseholdForm
              disabled={vm.busy}
              onStale={vm.handleStale}
              onSave={vm.create}
            />
          ) : (
            <p>Ask an admin to set up your household</p>
          )}
        </section>
      ) : (
        <>
          <section className={styles.card} aria-labelledby="details-heading">
            <h2 id="details-heading">Household details</h2>
            {vm.canManage ? (
              <HouseholdForm
                key={`${household.id}:${household.name}:${household.timezone}`}
                household={household}
                disabled={vm.busy}
                onStale={vm.handleStale}
                onSave={vm.update}
              />
            ) : (
              <dl className={styles.details}>
                <dt>Name</dt>
                <dd>{household.name}</dd>
                <dt>Time zone</dt>
                <dd>{household.timezone}</dd>
              </dl>
            )}
          </section>
          <section className={styles.card} aria-labelledby="members-heading">
            <h2 id="members-heading">Members</h2>
            <MemberList
              members={household.members}
              ownerUserId={household.ownerUserId}
            />
            {vm.canManage && (
              <>
                <h3>Add a member</h3>
                <AddMemberForm
                  key={household.id}
                  disabled={vm.busy}
                  onStale={vm.handleStale}
                  onAdd={vm.addMember}
                />
              </>
            )}
          </section>
          {vm.isAdmin && (
            <DeleteHousehold
              key={household.id}
              disabled={vm.busy}
              onStale={vm.handleStale}
              onDelete={vm.remove}
            />
          )}
        </>
      )}
    </>
  );
}

export function Household() {
  const store = useHouseholdStore();
  return (
    <div className={styles.container}>
      <PageTitle>Household</PageTitle>
      <ResourceBoundary
        store={store}
        fallback={<HouseholdFallback />}
        failure="Unable to load household."
        notification={{
          key: "household-unavailable",
          message: "We couldn't load your household. Please try again.",
        }}
      >
        <HouseholdContent />
      </ResourceBoundary>
    </div>
  );
}
