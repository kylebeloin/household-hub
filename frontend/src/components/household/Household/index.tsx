import { useState } from "react";
import { useHouseholdStore } from "../../../contexts/household";
import type {
  IHousehold,
  IHouseholdInput,
  IHouseholdMember,
} from "../../../models";
import { useFormInput } from "../../../view-models/useFormInput";
import { useHouseholdViewModel } from "../../../view-models/useHouseholdViewModel";
import {
  getBrowserTimeZone,
  INVALID_TIME_ZONE_MESSAGE,
  isValidTimeZone,
} from "../../../utils/timezone";
import { AddButton } from "../../actions/AddButton";
import { Button } from "../../actions/Button";
import { ResourceBoundary } from "../../errors/ResourceBoundary";
import { Form } from "../../forms/Form";
import { FormGroup, FormRow } from "../../forms/FormGroup";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField } from "../../forms/TextField";
import { ConfirmDialog, Modal } from "../../overlays";
import { AddMemberForm } from "../AddMemberForm";
import {
  householdFormMessages,
  householdStaleMessage,
} from "../householdFormMessages";
import { MemberList } from "../MemberList";
import { MemberManagement } from "../MemberManagement";
import { HouseholdFallback } from "./Fallback";
import type { IHouseholdFormInputs } from "./IHouseholdFormInputs";
import { PageTitle } from "../../navigation/PageTitle";
import { Card } from "../../content/Card";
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
      <FormGroup>
        <FormRow>
          <TextField
            label="Household name"
            required
            maxLength={200}
            {...bind("name")}
          />
        </FormRow>
        <FormRow>
          <TextField
            label="Time zone"
            required
            placeholder="e.g. Europe/London"
            {...bind("timezone")}
          />
        </FormRow>
      </FormGroup>
      <FormMessages />
      <SubmitButton label={household ? "Save changes" : "Create household"} />
    </Form>
  );
}

interface IDeleteHouseholdProps {
  /** Resolves to an error message, or `null` once deleted. */
  onDelete: () => Promise<string | null>;
  disabled: boolean;
}

function DeleteHousehold({ onDelete, disabled }: IDeleteHouseholdProps) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");

  return (
    <>
      <Button
        variant="danger-quiet"
        type="button"
        disabled={disabled}
        onClick={() => {
          setError("");
          setConfirming(true);
        }}
      >
        Delete household
      </Button>
      <ConfirmDialog
        open={confirming}
        title="Delete this household?"
        message="Its shared calendars, to-dos, chores and grocery lists are removed. This cannot be undone."
        confirmLabel="Delete household"
        destructive
        pending={disabled}
        error={error}
        onConfirm={() => {
          void onDelete().then((message) => {
            if (message) setError(message);
            else setConfirming(false);
          });
        }}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}

function HouseholdContent() {
  const vm = useHouseholdViewModel();
  const [adding, setAdding] = useState(false);
  const [managing, setManaging] = useState<IHouseholdMember | null>(null);
  const { household } = vm;
  const notice = vm.changed ? householdStaleMessage.message : vm.message;

  return (
    <>
      <p className={styles.notice} role="status" aria-live="polite">
        {notice}
      </p>
      {!household ? (
        <Card className={styles.formCard} aria-labelledby="create-heading">
          <h2 className={styles.heading} id="create-heading">
            No household yet
          </h2>
          {vm.isAdmin ? (
            <HouseholdForm
              disabled={vm.busy}
              onStale={vm.handleStale}
              onSave={vm.create}
            />
          ) : (
            <p>Ask an admin to set up your household</p>
          )}
        </Card>
      ) : (
        <>
          <Card className={styles.formCard} aria-label="Household details">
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
          </Card>
          <Card className={styles.card} aria-labelledby="members-heading">
            <h2 className={styles.heading} id="members-heading">
              Members
            </h2>
            <MemberList
              members={household.members}
              ownerUserId={household.ownerUserId}
              canManage={vm.canManage}
              isAdmin={vm.isAdmin}
              onManage={setManaging}
            />
          </Card>
          <Modal
            open={managing !== null}
            title={`Manage ${managing?.displayName ?? "member"}`}
            onClose={() => setManaging(null)}
          >
            {managing && (
              <MemberManagement
                key={managing.id}
                member={managing}
                currentUserId={vm.user.id}
                ownerUserId={household.ownerUserId}
                isAdmin={vm.isAdmin}
                disabled={vm.busy}
                onStale={vm.handleStale}
                onUpdate={vm.updateMember}
                onResetPassword={vm.resetMemberPassword}
                onRemove={vm.removeMember}
                onClose={() => setManaging(null)}
              />
            )}
          </Modal>
          {vm.canManage && (
            <>
              <AddButton label="Add a member" onClick={() => setAdding(true)} />
              <Modal
                open={adding}
                title="Add a member"
                onClose={() => setAdding(false)}
              >
                <AddMemberForm
                  key={household.id}
                  disabled={vm.busy}
                  onStale={vm.handleStale}
                  onAdd={vm.addMember}
                  onAdded={() => setAdding(false)}
                />
              </Modal>
            </>
          )}
          {vm.isAdmin && (
            <DeleteHousehold
              key={household.id}
              disabled={vm.busy}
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
