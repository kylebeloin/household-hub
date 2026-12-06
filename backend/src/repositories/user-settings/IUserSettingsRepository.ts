import type { DomainError } from "../../errors";
import type {
  IUserSettings,
  IUserSettingsUpdate,
} from "../../models/user-settings";
import type { Result } from "../../utils/types";

export interface IUserSettingsRepository {
  update(
    actorId: string,
    data: IUserSettingsUpdate,
  ): Promise<Result<IUserSettings, DomainError>>;
}
