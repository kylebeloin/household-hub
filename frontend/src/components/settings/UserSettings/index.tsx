import type { IUser, IUserSettingsInput } from "../../../models";
import { useSignedInUser, useUserStore } from "../../../contexts/user";
import {
  INVALID_TIME_ZONE_MESSAGE,
  isValidTimeZone,
} from "../../../utils/timezone";
import { useFormInput } from "../../../view-models/useFormInput";
import { Form, type IFormMessages, type IFormOutcome } from "../../forms/Form";
import { FormGroup, FormRow } from "../../forms/FormGroup";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField } from "../../forms/TextField";
import { Avatar, useFallbackColor } from "../../user/Avatar";
import { ColorPicker } from "../ColorPicker";
import { AccountSecurity } from "../AccountSecurity";
import { AppearanceSettings } from "../AppearanceSettings";
import type { IUserSettingsFormInputs } from "./IUserSettingsFormInputs";
import { PageTitle } from "../../navigation/PageTitle";
import { Card } from "../../content/Card";
import styles from "./styles.module.css";

const messages: IFormMessages = {
  failed: {
    key: "settings-write-failed",
    message: "Settings could not be saved. Please try again.",
  },
  stale: {
    key: "settings-session-changed",
    message:
      "Your session changed. Your settings were not saved; check the current account before trying again.",
  },
};

interface ISettingsContentProps {
  user: IUser;
}

function SettingsContent({ user }: ISettingsContentProps) {
  const { settings } = user;
  const { updateSettings } = useUserStore();
  const defaultColor = useFallbackColor(user.id);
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
      <PageTitle>Settings</PageTitle>
      <Card as="div" className={styles.card}>
        <Form action={save} messages={messages} validate={validate}>
          <FormGroup>
            <FormRow>
              <ColorPicker
                color={values.color}
                defaultColor={defaultColor}
                onChange={(color) => set("color", color)}
                preview={
                  <Avatar
                    userId={user.id}
                    name={user.displayName}
                    color={values.color}
                    avatarUrl={settings.avatarUrl}
                  />
                }
              />
            </FormRow>
            <FormRow>
              <TextField
                label="Personal time zone"
                placeholder="e.g. Europe/London"
                help="Leave blank to use the household's."
                {...bind("timezone")}
              />
            </FormRow>
          </FormGroup>
          <FormMessages />
          <SubmitButton label="Save settings" pendingLabel="Saving…" />
        </Form>
      </Card>
      <AppearanceSettings />
      <AccountSecurity user={user} />
    </div>
  );
}

export function UserSettings() {
  const user = useSignedInUser();
  return <SettingsContent key={user.id} user={user} />;
}
