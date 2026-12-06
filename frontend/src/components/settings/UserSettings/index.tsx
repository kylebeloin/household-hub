import { use, useState, type FormEvent } from "react";
import type { IUser, IUserSettingsInput } from "../../../models";
import { UserSettingsSessionChangedError } from "../../../services/userSettingsService";
import { useUser } from "../../auth/UserProvider";
import { NotificationType, useNotification } from "../../notifications";
import { Avatar, fallbackColor } from "../../user/Avatar";
import { ColorPicker } from "../ColorPicker";
import styles from "./styles.module.css";

interface ISettingsContentProps {
  user: IUser;
}

function SettingsContent({ user }: ISettingsContentProps) {
  const { settings } = user;
  const { refresh: refreshUser, updateSettings } = useUser();
  const notify = useNotification();
  const [color, setColor] = useState(settings.color);
  const [timezone, setTimezone] = useState(settings.timezone ?? "");
  const [pending, setPending] = useState(false);
  const [sessionChanged, setSessionChanged] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || sessionChanged) return;
    const trimmedTimezone = timezone.trim() || null;
    setMessage("");
    if (trimmedTimezone) {
      try {
        new Intl.DateTimeFormat("en", { timeZone: trimmedTimezone });
      } catch {
        setError("Enter a valid IANA time zone, such as Europe/London.");
        return;
      }
    }
    setError("");
    const input: IUserSettingsInput = {};
    if (color !== settings.color) input.color = color;
    if (trimmedTimezone !== settings.timezone) input.timezone = trimmedTimezone;
    if (Object.keys(input).length === 0) {
      setMessage("No changes to save.");
      return;
    }
    setPending(true);
    try {
      await updateSettings(user, input);
      setTimezone(trimmedTimezone ?? "");
      setMessage("Settings saved.");
    } catch (error) {
      if (error instanceof UserSettingsSessionChangedError) {
        const explanation =
          "Your session changed. Your settings were not saved; check the current account before trying again.";
        setSessionChanged(true);
        setError(explanation);
        notify({
          type: NotificationType.Basic,
          key: "settings-session-changed",
          content: { title: "Session changed", body: explanation },
          options: { isError: true },
        });
        refreshUser();
        return;
      }
      setError("Settings could not be saved. Please try again.");
      notify({
        type: NotificationType.Basic,
        key: "settings-write-failed",
        content: {
          title: "Settings not saved",
          body: "Please check your details and try again.",
        },
        options: { isError: true },
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={styles.container}>
      <h1>Settings</h1>
      <section className={styles.card} aria-labelledby="preferences-heading">
        <h2 id="preferences-heading">Personal preferences</h2>
        <div className={styles.preview}>
          <Avatar
            userId={user.id}
            name={user.displayName}
            color={color}
            avatarUrl={settings.avatarUrl}
          />
          <span>{user.displayName}</span>
        </div>
        <form className={styles.form} onSubmit={submit}>
          <ColorPicker
            color={color}
            defaultColor={fallbackColor(user.id)}
            onChange={setColor}
            disabled={pending || sessionChanged}
          />
          <label className={styles.label} htmlFor="personal-timezone">
            Personal time zone
          </label>
          <input
            className={styles.input}
            id="personal-timezone"
            value={timezone}
            onChange={(event) => setTimezone(event.target.value)}
            disabled={pending || sessionChanged}
            aria-describedby="personal-timezone-help"
          />
          <small id="personal-timezone-help">
            Optional IANA time zone, for example Europe/London or UTC. Leave
            blank to use the default.
          </small>
          <p className={styles.error} role="alert">
            {error}
          </p>
          <p role="status" aria-live="polite">
            {message}
          </p>
          <button
            className={styles.button}
            type="submit"
            disabled={pending || sessionChanged}
          >
            {pending ? "Saving…" : "Save settings"}
          </button>
          {sessionChanged && (
            <button type="button" onClick={() => window.location.reload()}>
              Reload page
            </button>
          )}
        </form>
      </section>
    </div>
  );
}

export function UserSettings() {
  const { userPromise } = useUser();
  const user = use(userPromise);
  return user ? <SettingsContent key={user.id} user={user} /> : null;
}
