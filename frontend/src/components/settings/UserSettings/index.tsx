import { use } from "react";
import type { IUser, IUserSettingsInput } from "../../../models";
import {
  INVALID_TIME_ZONE_MESSAGE,
  isValidTimeZone,
} from "../../../utils/timezone";
import { useFormInput } from "../../../view-models/useFormInput";
import { useUser } from "../../auth/UserProvider";
import { Form, type IFormMessages, type IFormOutcome } from "../../forms/Form";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField } from "../../forms/TextField";
import { Avatar, fallbackColor } from "../../user/Avatar";
import { ColorPicker } from "../ColorPicker";
import type { IUserSettingsFormInputs } from "./IUserSettingsFormInputs";
import styles from "./styles.module.css";

const messages: IFormMessages = {
  failed: {
    key: "settings-write-failed",
    title: "Settings not saved",
    body: "Please check your details and try again.",
    error: "Settings could not be saved. Please try again.",
  },
  stale: {
    key: "settings-session-changed",
    title: "Session changed",
    body: "Your session changed. Your settings were not saved; check the current account before trying again.",
  },
};

interface ISettingsContentProps {
  user: IUser;
}

function SettingsContent({ user }: ISettingsContentProps) {
  const { settings } = user;
  const { refresh: refreshUser, updateSettings } = useUser();
  const { values, set, patch, bind } = useFormInput<IUserSettingsFormInputs>({
    color: settings.color,
    timezone: settings.timezone ?? "",
  });
  const timezone = values.timezone.trim() || null;

  function validate() {
    return timezone && !isValidTimeZone(timezone)
      ? INVALID_TIME_ZONE_MESSAGE
      : null;
  }

  async function save(): Promise<IFormOutcome> {
    const input: IUserSettingsInput = {};
    if (values.color !== settings.color) input.color = values.color;
    if (timezone !== settings.timezone) input.timezone = timezone;
    if (Object.keys(input).length === 0) {
      return { message: "No changes to save." };
    }
    await updateSettings(user, input);
    patch({ timezone: timezone ?? "" });
    return { message: "Settings saved." };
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
            color={values.color}
            avatarUrl={settings.avatarUrl}
          />
          <span>{user.displayName}</span>
        </div>
        <Form
          action={save}
          messages={messages}
          validate={validate}
          onStale={refreshUser}
        >
          <ColorPicker
            color={values.color}
            defaultColor={fallbackColor(user.id)}
            onChange={(color) => set("color", color)}
          />
          <TextField
            label="Personal time zone"
            help="Optional IANA time zone, for example Europe/London or UTC. Leave blank to use the default."
            {...bind("timezone")}
          />
          <FormMessages />
          <SubmitButton label="Save settings" pendingLabel="Saving…" />
        </Form>
      </section>
    </div>
  );
}

export function UserSettings() {
  const { userPromise } = useUser();
  const user = use(userPromise);
  return user ? <SettingsContent key={user.id} user={user} /> : null;
}
