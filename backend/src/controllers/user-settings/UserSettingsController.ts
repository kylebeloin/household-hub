import { Controller, Patch, Protected } from "../../decorators";
import { RequestContext } from "../../http";
import { validateBody, validateUserHeader } from "../../middleware";
import type { IUserSettings } from "../../models/user-settings";
import { userSettingsUpdateSchema } from "../../services/user-settings";
import { unwrap } from "../../utils/unwrap";
import type { IUserSettingsService } from "./types";

@Controller("/api/me/settings")
@Protected()
export class UserSettingsController {
  constructor(private readonly userSettings: IUserSettingsService) {}

  private get current(): RequestContext {
    return RequestContext.current;
  }

  @Patch("", [validateUserHeader, validateBody(userSettingsUpdateSchema)])
  async update(): Promise<IUserSettings> {
    return unwrap(
      await this.userSettings.update(
        this.current.user.id,
        this.current.validatedBody(),
      ),
    );
  }
}
