import { Controller, Get, Patch, Protected } from "../../decorators";
import { RequestContext } from "../../http";
import { validateBody } from "../../middleware";
import type { IUserSettings } from "../../models/user-settings";
import { settingsUpdateSchema } from "../../services/user-settings";
import { unwrap } from "../../utils/unwrap";
import type { IUserSettingsService } from "./types";
import { validateExpectedUser } from "./validateExpectedUser";

@Controller("/api/me/settings")
@Protected()
export class UserSettingsController {
  constructor(private readonly settings: IUserSettingsService) {}

  @Get()
  async get(): Promise<IUserSettings> {
    return unwrap(await this.settings.get(RequestContext.current.user.id));
  }

  @Patch("", [validateExpectedUser, validateBody(settingsUpdateSchema)])
  async update(): Promise<IUserSettings> {
    return unwrap(
      await this.settings.update(
        RequestContext.current.user.id,
        RequestContext.current.validatedBody(),
      ),
    );
  }
}
