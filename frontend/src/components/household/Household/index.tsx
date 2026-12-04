import { Suspense, use, useState, type FormEvent } from "react";
import type { IHousehold, IHouseholdInput } from "../../../models";
import {
  HouseholdContextChangedError,
  type IHouseholdData,
} from "../../../services/householdService";
import { useHouseholdViewModel } from "../../../view-models/useHouseholdViewModel";
import { useUser } from "../../auth/UserProvider";
import { ErrorBoundary } from "../../errors/ErrorBoundary";
import { NotificationType, useNotification } from "../../notifications";
import { AddMemberForm } from "../AddMemberForm";
import { MemberList } from "../MemberList";
import styles from "./styles.module.css";

interface IHouseholdFormProps {
  household?: IHousehold;
  pending: boolean;
  onSave: (input: IHouseholdInput) => Promise<boolean>;
}

function HouseholdForm({ household, pending, onSave }: IHouseholdFormProps) {
  const [name, setName] = useState(household?.name ?? "");
  const [timezone, setTimezone] = useState(
    household?.timezone ??
      Intl.DateTimeFormat().resolvedOptions().timeZone ??
      "UTC",
  );
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedTimezone = timezone.trim();
    if (!trimmedName || !trimmedTimezone) {
      setError("Enter a name and time zone.");
      return;
    }
    try {
      new Intl.DateTimeFormat("en", { timeZone: trimmedTimezone });
    } catch {
      setError("Enter a valid IANA time zone, such as Europe/London.");
      return;
    }
    setError("");
    await onSave({ name: trimmedName, timezone: trimmedTimezone });
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <label className={styles.label} htmlFor="household-name">
        Household name
      </label>
      <input
        className={styles.input}
        id="household-name"
        required
        maxLength={200}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <label className={styles.label} htmlFor="household-timezone">
        Time zone
      </label>
      <input
        className={styles.input}
        id="household-timezone"
        required
        value={timezone}
        onChange={(event) => setTimezone(event.target.value)}
        aria-describedby="timezone-help"
      />
      <small id="timezone-help">
        Use an IANA time zone, for example Europe/London or UTC.
      </small>
      <p className={styles.error} role="alert">
        {error}
      </p>
      <button className={styles.button} type="submit" disabled={pending}>
        {household ? "Save changes" : "Create household"}
      </button>
    </form>
  );
}

function DeleteHousehold({
  busy,
  onDelete,
}: {
  busy: boolean;
  onDelete: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <section className={styles.card} aria-labelledby="delete-heading">
      <h2 id="delete-heading">Delete household</h2>
      <p>Deleting the household removes its shared household data.</p>
      <label className={styles.confirm}>
        <input
          type="checkbox"
          checked={confirmDelete}
          disabled={busy}
          onChange={(event) => setConfirmDelete(event.target.checked)}
        />
        I understand that this cannot be undone.
      </label>
      <button
        className={styles.button}
        type="button"
        disabled={!confirmDelete || busy}
        onClick={onDelete}
      >
        Delete household
      </button>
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
  const notify = useNotification();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [formVersion, setFormVersion] = useState(0);
  const isAdmin = user?.role === "admin";
  const canManage =
    isAdmin || (!!user && data?.household.ownerUserId === user.id);
  const busy = pending || model.isRefreshing || isUserRefreshing;

  async function perform(
    action: () => Promise<void>,
    success: string,
    refreshSession = false,
  ) {
    if (busy) return false;
    setPending(true);
    setMessage("");
    try {
      await action();
      model.refresh();
      if (refreshSession) refreshUser();
      setMessage(success);
      return true;
    } catch (error) {
      if (error instanceof HouseholdContextChangedError) {
        const explanation =
          "Your household changed. The change was not saved; review the refreshed household before trying again.";
        setFormVersion((version) => version + 1);
        setMessage(explanation);
        notify({
          type: NotificationType.Basic,
          key: "household-context-changed",
          content: { title: "Household changed", body: explanation },
          options: { isError: true },
        });
        model.refresh();
        refreshUser();
        return false;
      }
      notify({
        type: NotificationType.Basic,
        key: "household-write-failed",
        content: {
          title: "Household change failed",
          body: "Please check your details and permissions, then try again.",
        },
        options: { isError: true },
      });
      setMessage("The change could not be saved. Please try again.");
      return false;
    } finally {
      setPending(false);
    }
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
              pending={busy}
              onSave={(input) =>
                perform(() => model.create(input), "Household created.", true)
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
                pending={busy}
                onSave={(input) =>
                  perform(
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
                  pending={busy}
                  onAdd={(input) =>
                    perform(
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
              busy={busy}
              onDelete={() =>
                void perform(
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
