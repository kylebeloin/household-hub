import type { DomainError } from "../../errors";
import type {
  IUserSettings,
  IUserSettingsUpdate,
} from "../../models/user-settings";
import type { Result } from "../../utils/types";
import { Access, withActor } from "../access";
import type { IUserSettingsRepository } from "./IUserSettingsRepository";

export class PostgresUserSettingsRepository implements IUserSettingsRepository {
  async update(
    actorId: string,
    data: IUserSettingsUpdate,
  ): Promise<Result<IUserSettings, DomainError>> {
    return withActor(actorId, Access.any, async (client) => {
      const result = await client.query<IUserSettings>(
        `INSERT INTO user_settings (user_id, color, timezone)
         VALUES ($1, $2, $3)
         ON CONFLICT (user_id) DO UPDATE SET
           color = CASE WHEN $4 THEN EXCLUDED.color ELSE user_settings.color END,
           timezone = CASE WHEN $5 THEN EXCLUDED.timezone ELSE user_settings.timezone END,
           updated_at = now()
         RETURNING color, NULL AS "avatarUrl", timezone`,
        [
          actorId,
          data.color ?? null,
          data.timezone ?? null,
          data.color !== undefined,
          data.timezone !== undefined,
        ],
      );
      return [result.rows[0], null];
    });
  }
}
