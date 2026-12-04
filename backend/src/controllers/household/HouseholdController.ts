import { Controller, Delete, Get, Patch, Post } from "../../decorators";
import {
  RequestContext,
  HttpConflict,
  HttpForbidden,
  HttpNotFound,
  HttpStatus,
  type HttpError,
} from "../../http";
import {
  requireAuth,
  validateBody,
  validateHouseholdHeader,
} from "../../middleware";
import type { IHousehold, IHouseholdMember } from "../../models/household";
import type { HouseholdError } from "../../repositories/household";
import {
  householdInputSchema,
  householdMemberInputSchema,
  householdUpdateSchema,
} from "../../services/household";
import type { IAuthService, Middleware } from "../../types";
import type { Result } from "../../utils/types";
import type { IHouseholdService } from "./types";

const householdErrors: Record<HouseholdError, () => HttpError> = {
  forbidden: () => new HttpForbidden(),
  "not-found": () => new HttpNotFound(),
  conflict: () => new HttpConflict(),
  "stale-household": () =>
    new HttpConflict("Household changed", "HOUSEHOLD_CONTEXT_CHANGED"),
};

function unwrap<T>(result: Result<T, HouseholdError>): T {
  const [value, error] = result;
  if (error) throw householdErrors[error]();
  return value;
}

@Controller("/api/household")
export class HouseholdController {
  readonly authenticate: Middleware;

  constructor(
    auth: IAuthService,
    private readonly households: IHouseholdService,
  ) {
    this.authenticate = requireAuth(auth);
  }

  private get current(): RequestContext {
    return RequestContext.current;
  }

  @Get<HouseholdController>("", (c) => [c.authenticate])
  async get(): Promise<IHousehold> {
    return unwrap(await this.households.get(this.current.user.id));
  }

  @Post<HouseholdController>(
    "",
    (c) => [c.authenticate, validateBody(householdInputSchema)],
    { status: HttpStatus.Created },
  )
  async create(): Promise<IHousehold> {
    return unwrap(
      await this.households.create(
        this.current.user.id,
        this.current.validatedBody(),
      ),
    );
  }

  @Patch<HouseholdController>("", (c) => [
    c.authenticate,
    validateHouseholdHeader,
    validateBody(householdUpdateSchema),
  ])
  async update(): Promise<IHousehold> {
    return unwrap(
      await this.households.update(
        this.current.user.id,
        this.current.validatedBody(),
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Delete<HouseholdController>("", (c) => [
    c.authenticate,
    validateHouseholdHeader,
  ])
  async remove(): Promise<void> {
    unwrap(
      await this.households.delete(
        this.current.user.id,
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Get<HouseholdController>("/members", (c) => [
    c.authenticate,
    validateHouseholdHeader,
  ])
  async listMembers(): Promise<IHouseholdMember[]> {
    return unwrap(
      await this.households.listMembers(
        this.current.user.id,
        this.current.expectedHouseholdId,
      ),
    );
  }

  @Post<HouseholdController>(
    "/members",
    (c) => [
      c.authenticate,
      validateHouseholdHeader,
      validateBody(householdMemberInputSchema),
    ],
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
}
