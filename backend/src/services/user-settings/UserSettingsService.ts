import type { IUserSettingsUpdate } from "../../models/user-settings";
import type { IUserSettingsRepository } from "../../repositories/user-settings";
import { settingsUpdateSchema } from "./settingsSchemas";

export class UserSettingsService {
  constructor(private readonly repository: IUserSettingsRepository) {}

  get(actorId: string) {
    return this.repository.get(actorId);
  }

  update(actorId: string, input: IUserSettingsUpdate) {
    return this.repository.update(actorId, settingsUpdateSchema.parse(input));
  }
}
