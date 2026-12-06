import type { IUserSettingsUpdate } from "../../models/user-settings";
import type { IUserSettingsRepository } from "../../repositories/user-settings";
import { userSettingsUpdateSchema } from "./userSettingsSchemas";

export class UserSettingsService {
  constructor(private readonly repository: IUserSettingsRepository) {}

  update(actorId: string, input: IUserSettingsUpdate) {
    return this.repository.update(
      actorId,
      userSettingsUpdateSchema.parse(input),
    );
  }
}
