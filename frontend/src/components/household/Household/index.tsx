import { Suspense, use, useState, type FormEvent } from "react";
import type { IHousehold, IHouseholdInput } from "../../../models";
import type { IHouseholdData } from "../../../services/householdService";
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
    household?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC",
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
      <label className={styles.label} htmlFor="household-name">Household name</label>
      <input className={styles.input} id="household-name" required maxLength={200}
        value={name} onChange={(event) => setName(event.target.value)} />
      <label className={styles.label} htmlFor="household-timezone">Time zone</label>
      <input className={styles.input} id="household-timezone" required
        value={timezone} onChange={(event) => setTimezone(event.target.value)}
        aria-describedby="timezone-help" />
      <small id="timezone-help">Use an IANA time zone, for example Europe/London or UTC.</small>
      <p className={styles.error} role="alert">{error}</p>
      <button className={styles.button} type="submit" disabled={pending}>
        {household ? "Save changes" : "Create household"}
      </button>
    </form>
  );
}

function HouseholdContent({ promise, model }: {
  promise: Promise<IHouseholdData | null>;
  model: ReturnType<typeof useHouseholdViewModel>;
}) {
  const data = use(promise);
  const { userPromise, refresh: refreshUser } = useUser();
  const user = use(userPromise);
  const notify = useNotification();
  const [pending, setPending] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [message, setMessage] = useState("");
  const isAdmin = user?.role === "admin";
  const canManage = isAdmin || (!!user && data?.household.ownerUserId === user.id);

  async function perform(action: () => Promise<void>, success: string, refreshSession = false) {
    if (pending) return false;
    setPending(true);
    setMessage("");
    try {
      await action();
      model.refresh();
      if (refreshSession) refreshUser();
      setMessage(success);
      return true;
    } catch {
      notify({
        type: NotificationType.Basic,
        key: "household-write-failed",
        content: { title: "Household change failed", body: "Please check your details and permissions, then try again." },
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
      <p role="status" aria-live="polite">{message}</p>
      {!data ? (
        <section className={styles.card} aria-labelledby="create-heading">
          <h2 id="create-heading">No household yet</h2>
          {isAdmin ? (
            <HouseholdForm pending={pending} onSave={(input) =>
              perform(() => model.create(input), "Household created.", true)} />
          ) : <p>Ask an admin to set up your household</p>}
        </section>
      ) : (
        <>
          <section className={styles.card} aria-labelledby="details-heading">
            <h2 id="details-heading">Household details</h2>
            {canManage ? (
              <HouseholdForm key={`${data.household.id}:${data.household.name}:${data.household.timezone}`}
                household={data.household} pending={pending} onSave={(input) =>
                  perform(() => model.update(data.household.id, input), "Household updated.")} />
            ) : (
              <dl className={styles.details}>
                <dt>Name</dt><dd>{data.household.name}</dd>
                <dt>Time zone</dt><dd>{data.household.timezone}</dd>
              </dl>
            )}
          </section>
          <section className={styles.card} aria-labelledby="members-heading">
            <h2 id="members-heading">Members</h2>
            <MemberList members={data.members} ownerUserId={data.household.ownerUserId} />
            {canManage && (
              <>
                <h3>Add a member</h3>
                <AddMemberForm pending={pending} onAdd={(input) =>
                  perform(() => model.addMember(data.household.id, input), "Member added.")} />
              </>
            )}
          </section>
          {isAdmin && (
            <section className={styles.card} aria-labelledby="delete-heading">
              <h2 id="delete-heading">Delete household</h2>
              <p>Deleting the household removes its shared household data.</p>
              <label className={styles.confirm}>
                <input type="checkbox" checked={confirmDelete}
                  onChange={(event) => setConfirmDelete(event.target.checked)} />
                I understand that this cannot be undone.
              </label>
              <button className={styles.button} type="button" disabled={!confirmDelete || pending}
                onClick={() => void perform(
                  () => model.deleteHousehold(data.household.id),
                  "Household deleted.",
                  true,
                )}>
                Delete household
              </button>
            </section>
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
    <ErrorBoundary resetKeys={[model.householdPromise]}
      onError={() => notify({
        type: NotificationType.Basic,
        key: "household-unavailable",
        content: { title: "Household unavailable", body: "We couldn't load your household. Please try again." },
        options: { isError: true },
      })}
      fallback={<div><p>Unable to load household.</p>
        <button className={styles.button} type="button" onClick={model.refresh}
          disabled={model.isRefreshing}>Try again</button></div>}>
      <Suspense fallback={<p role="status">Loading household…</p>}>
        <HouseholdContent promise={model.householdPromise} model={model} />
      </Suspense>
    </ErrorBoundary>
  );
}
