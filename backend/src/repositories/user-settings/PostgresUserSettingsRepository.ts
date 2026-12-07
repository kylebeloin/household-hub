import type { DomainError } from "../../errors";
import type {
  IUserSettings,
  IUserSettingsUpdate,
} from "../../models/user-settings";
import type { Result } from "../../utils/types";
import { Access, withActor } from "../access";
import { InvalidCalendarError } from "../calendar/errors";
import type { IUserSettingsRepository } from "./IUserSettingsRepository";
import { settingsJson } from "./settingsSql";

export class PostgresUserSettingsRepository implements IUserSettingsRepository {
  async update(
    actorId: string,
    data: IUserSettingsUpdate,
  ): Promise<Result<IUserSettings, DomainError>> {
    return withActor<IUserSettings>(
      actorId,
      Access.any,
      async (client, actor) => {
        const hidden = data.hiddenCalendarIds;
        if (hidden) {
          const owned = await client.query(
            `SELECT id FROM calendars WHERE id = ANY($1::uuid[]) AND household_id = $2
             FOR KEY SHARE`,
            [hidden, actor.householdId],
          );
          if (owned.rowCount !== hidden.length)
            return [null, new InvalidCalendarError()];
          await client.query(
            `UPDATE user_calendar_preferences SET hidden = false, updated_at = now()
             WHERE user_id = $1 AND hidden AND NOT (calendar_id = ANY($2::uuid[]))`,
            [actorId, hidden],
          );
          await client.query(
            `INSERT INTO user_calendar_preferences (user_id, calendar_id, hidden)
             SELECT $1, unnest($2::uuid[]), true
             ON CONFLICT (user_id, calendar_id) DO UPDATE SET hidden = true, updated_at = now()
             WHERE NOT user_calendar_preferences.hidden`,
            [actorId, hidden],
          );
        }
        await client.query(
          `INSERT INTO user_settings (user_id, color, timezone)
           VALUES ($1, $2, $3)
           ON CONFLICT (user_id) DO UPDATE SET
             color = CASE WHEN $4 THEN EXCLUDED.color ELSE user_settings.color END,
             timezone = CASE WHEN $5 THEN EXCLUDED.timezone ELSE user_settings.timezone END,
             updated_at = now()`,
          [
            actorId,
            data.color ?? null,
            data.timezone ?? null,
            data.color !== undefined,
            data.timezone !== undefined,
          ],
        );
        const result = await client.query<{ settings: IUserSettings }>(
          `SELECT ${settingsJson} AS settings
           FROM users u LEFT JOIN user_settings s ON s.user_id = u.id WHERE u.id = $1`,
          [actorId],
        );
        return [result.rows[0].settings, null];
      },
    );
  }
}
