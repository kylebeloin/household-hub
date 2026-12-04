import type { DomainError } from "../../errors";
import type {
  IUserSettings,
  IUserSettingsUpdate,
} from "../../models/user-settings";
import type { Result } from "../../utils/types";

export interface IUserSettingsRepository {
  get(actorId: string): Promise<Result<IUserSettings, DomainError>>;
  update(
    actorId: string,
    data: IUserSettingsUpdate,
  ): Promise<Result<IUserSettings, DomainError>>;
}
