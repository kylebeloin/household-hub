import type { Request, Response } from "express";
import { Controller, Delete, Get, Patch, Post } from "../decorators";
import {
  currentUser,
  expectedHouseholdId,
  HttpErrors,
  HttpStatus,
  validatedBody,
  type HttpError,
} from "../http";
import {
  requireAuth,
  validateBody,
  validateHouseholdHeader,
} from "../middleware";
import type { IHousehold, IHouseholdMember } from "../models/household";
import type {
  HouseholdError,
  HouseholdResult,
} from "../repositories/household";
import {
  householdInputSchema,
  householdMemberInputSchema,
  householdUpdateSchema,
  type HouseholdService,
} from "../services/household";
import type { IAuthService, Middleware } from "../types";

export type IHouseholdService = Pick<
  HouseholdService,
  "get" | "listMembers" | "create" | "update" | "delete" | "addMember"
>;

const householdErrors: Record<HouseholdError, () => HttpError> = {
  forbidden: () => HttpErrors.forbidden(),
  "not-found": () => HttpErrors.notFound(),
  conflict: () => HttpErrors.conflict(),
  "stale-household": () =>
    HttpErrors.conflict("Household changed", "HOUSEHOLD_CONTEXT_CHANGED"),
};

function unwrap<T>(result: HouseholdResult<T>): T {
  if (result.error) throw householdErrors[result.error]();
  return result.value;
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

  @Get<HouseholdController>("", (c) => [c.authenticate])
  async get(_request: Request, response: Response): Promise<IHousehold> {
    return unwrap(await this.households.get(currentUser(response).id));
  }

  @Post<HouseholdController>(
    "",
    (c) => [c.authenticate, validateBody(householdInputSchema)],
    { status: HttpStatus.Created },
  )
  async create(_request: Request, response: Response): Promise<IHousehold> {
    return unwrap(
      await this.households.create(
        currentUser(response).id,
        validatedBody(response),
      ),
    );
  }

  @Patch<HouseholdController>("", (c) => [
    c.authenticate,
    validateHouseholdHeader,
    validateBody(householdUpdateSchema),
  ])
  async update(_request: Request, response: Response): Promise<IHousehold> {
    return unwrap(
      await this.households.update(
        currentUser(response).id,
        validatedBody(response),
        expectedHouseholdId(response),
      ),
    );
  }

  @Delete<HouseholdController>("", (c) => [
    c.authenticate,
    validateHouseholdHeader,
  ])
  async remove(_request: Request, response: Response): Promise<void> {
    unwrap(
      await this.households.delete(
        currentUser(response).id,
        expectedHouseholdId(response),
      ),
    );
  }

  @Get<HouseholdController>("/members", (c) => [
    c.authenticate,
    validateHouseholdHeader,
  ])
  async listMembers(
    _request: Request,
    response: Response,
  ): Promise<IHouseholdMember[]> {
    return unwrap(
      await this.households.listMembers(
        currentUser(response).id,
        expectedHouseholdId(response),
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
  async addMember(
    _request: Request,
    response: Response,
  ): Promise<IHouseholdMember> {
    return unwrap(
      await this.households.addMember(
        currentUser(response).id,
        validatedBody(response),
        expectedHouseholdId(response),
      ),
    );
  }
}
