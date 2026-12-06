import { Suspense, use, useState } from "react";
import type { IHousehold, IHouseholdInput } from "../../../models";
import type { IHouseholdData } from "../../../services/household";
import { useFormInput } from "../../../view-models/useFormInput";
import { useHouseholdViewModel } from "../../../view-models/useHouseholdViewModel";
import {
  getBrowserTimeZone,
  INVALID_TIME_ZONE_MESSAGE,
  isValidTimeZone,
} from "../../../utils/timezone";
import { useUser } from "../../auth/UserProvider";
import { ErrorBoundary } from "../../errors/ErrorBoundary";
import { Form } from "../../forms/Form";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField } from "../../forms/TextField";
import { NotificationType, useNotification } from "../../notifications";
import { AddMemberForm } from "../AddMemberForm";
import { householdFormMessages } from "../householdFormMessages";
import { MemberList } from "../MemberList";
import type { IHouseholdFormInputs } from "./IHouseholdFormInputs";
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
        onStale={onStale}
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

function HouseholdContent({
  promise,
  model,
}: {
  promise: Promise<IHouseholdData | null>;
  model: ReturnType<typeof useHouseholdViewModel>;
}) {
  const data = use(promise);
  const {
    userPromise,
    refresh: refreshUser,
    isRefreshing: isUserRefreshing,
  } = useUser();
  const user = use(userPromise);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [formVersion, setFormVersion] = useState(0);
  const isAdmin = user?.role === "admin";
  const canManage =
    isAdmin || (!!user && data?.household.ownerUserId === user.id);
  const busy = pending || model.isRefreshing || isUserRefreshing;

  // A failure rethrows to the Form, which owns the toast and inline error.
  async function run(
    work: () => Promise<void>,
    success: string,
    refreshSession = false,
  ) {
    setPending(true);
    setMessage("");
    try {
      await work();
      model.refresh();
      if (refreshSession) refreshUser();
      setMessage(success);
    } finally {
      setPending(false);
    }
  }

  // Remounting the forms discards their stale state once fresh data is loading.
  function handleStale() {
    setFormVersion((version) => version + 1);
    setMessage(householdFormMessages.stale?.body ?? "");
    model.refresh();
    refreshUser();
  }

  return (
    <div className={styles.container}>
      <h1>Household</h1>
      <p role="status" aria-live="polite">
        {message}
      </p>
      {!data ? (
        <section className={styles.card} aria-labelledby="create-heading">
          <h2 id="create-heading">No household yet</h2>
          {isAdmin ? (
            <HouseholdForm
              disabled={busy}
              onStale={handleStale}
              onSave={(input) =>
                run(() => model.create(input), "Household created.", true)
              }
            />
          ) : (
            <p>Ask an admin to set up your household</p>
          )}
        </section>
      ) : (
        <>
          <section className={styles.card} aria-labelledby="details-heading">
            <h2 id="details-heading">Household details</h2>
            {canManage ? (
              <HouseholdForm
                key={`${data.household.id}:${data.household.name}:${data.household.timezone}:${formVersion}`}
                household={data.household}
                disabled={busy}
                onStale={handleStale}
                onSave={(input) =>
                  run(
                    () => model.update(data.household.id, input),
                    "Household updated.",
                  )
                }
              />
            ) : (
              <dl className={styles.details}>
                <dt>Name</dt>
                <dd>{data.household.name}</dd>
                <dt>Time zone</dt>
                <dd>{data.household.timezone}</dd>
              </dl>
            )}
          </section>
          <section className={styles.card} aria-labelledby="members-heading">
            <h2 id="members-heading">Members</h2>
            <MemberList
              members={data.members}
              ownerUserId={data.household.ownerUserId}
            />
            {canManage && (
              <>
                <h3>Add a member</h3>
                <AddMemberForm
                  key={`${data.household.id}:${formVersion}`}
                  disabled={busy}
                  onStale={handleStale}
                  onAdd={(input) =>
                    run(
                      () => model.addMember(data.household.id, input),
                      "Member added.",
                    )
                  }
                />
              </>
            )}
          </section>
          {isAdmin && (
            <DeleteHousehold
              key={`${data.household.id}:${formVersion}`}
              disabled={busy}
              onStale={handleStale}
              onDelete={() =>
                run(
                  () => model.deleteHousehold(data.household.id),
                  "Household deleted.",
                  true,
                )
              }
            />
          )}
        </>
      )}
    </div>
  );
}

export function Household() {
  const model = useHouseholdViewModel();
  const notify = useNotification();

  return (
    <ErrorBoundary
      resetKeys={[model.householdPromise]}
      onError={() =>
        notify({
          type: NotificationType.Basic,
          key: "household-unavailable",
          content: {
            title: "Household unavailable",
            body: "We couldn't load your household. Please try again.",
          },
          options: { isError: true },
        })
      }
      fallback={
        <div>
          <p>Unable to load household.</p>
          <button
            className={styles.button}
            type="button"
            onClick={model.refresh}
            disabled={model.isRefreshing}
          >
            Try again
          </button>
        </div>
      }
    >
      <Suspense fallback={<p role="status">Loading household…</p>}>
        <HouseholdContent promise={model.householdPromise} model={model} />
      </Suspense>
    </ErrorBoundary>
  );
}
