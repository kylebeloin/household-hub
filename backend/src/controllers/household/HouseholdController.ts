import {
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  Protected,
  Admin,
} from "../../decorators";
import { RequestContext, HttpStatus } from "../../http";
import {
  idParamsSchema,
  validateBody,
  validateHouseholdHeader,
  validateParams,
  type IdParams,
} from "../../middleware";
import type { IHousehold, IHouseholdMember } from "../../models/household";
import {
  householdInputSchema,
  householdMemberInputSchema,
  householdMemberUpdateSchema,
  householdMemberPasswordSchema,
  householdUpdateSchema,
} from "../../services/household";
import { unwrap } from "../../utils/unwrap";
import type { IHouseholdService } from "./types";

@Controller("/api/household")
@Protected()
export class HouseholdController {
  constructor(private readonly households: IHouseholdService) {}

  private get current(): RequestContext {
    return RequestContext.current;
  }

  @Get()
  async get(): Promise<IHousehold> {
    return unwrap(await this.households.get(this.current.user.id));
  }

  @Post("", [validateBody(householdInputSchema)], {
    status: HttpStatus.Created,
  })
  async create(): Promise<IHousehold> {
    return unwrap(
      await this.households.create(
        this.current.user.id,
        this.current.validatedBody(),
      ),
    );
  }

  @Patch("", [validateHouseholdHeader, validateBody(householdUpdateSchema)])
  async update(): Promise<IHousehold> {
    return unwrap(
      await this.households.update(
        this.current.user.id,
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Delete("", [validateHouseholdHeader])
  @Admin()
  async remove(): Promise<void> {
    unwrap(
      await this.households.delete(
        this.current.user.id,
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Get("/members", [validateHouseholdHeader])
  async listMembers(): Promise<IHouseholdMember[]> {
    return unwrap(
      await this.households.listMembers(
        this.current.user.id,
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Post(
    "/members",
    [validateHouseholdHeader, validateBody(householdMemberInputSchema)],
    { status: HttpStatus.Created },
  )
  async addMember(): Promise<IHouseholdMember> {
    return unwrap(
      await this.households.addMember(
        this.current.user.id,
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Patch("/members/:id", [
    validateHouseholdHeader,
    validateParams(idParamsSchema),
    validateBody(householdMemberUpdateSchema),
  ])
  async updateMember(): Promise<void> {
    const { id } = this.current.validatedParams<IdParams>();
    unwrap(
      await this.households.updateMember(
        this.current.user.id,
        id,
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Post("/members/:id/password", [
    validateHouseholdHeader,
    validateParams(idParamsSchema),
    validateBody(householdMemberPasswordSchema),
  ])
  async resetMemberPassword(): Promise<void> {
    const { id } = this.current.validatedParams<IdParams>();
    const { password } = this.current.validatedBody<{ password: string }>();
    unwrap(
      await this.households.resetMemberPassword(
        this.current.user.id,
        id,
        password,
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Delete("/members/:id", [
    validateHouseholdHeader,
    validateParams(idParamsSchema),
  ])
  async removeMember(): Promise<void> {
    const { id } = this.current.validatedParams<IdParams>();
    unwrap(
      await this.households.removeMember(
        this.current.user.id,
        id,
        this.current.expectedHouseholdId,
      ),
    );
  }
}
