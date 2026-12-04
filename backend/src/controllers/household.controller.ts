import express, { type Request, type Response } from "express";
import { Controller, Delete, Get, Patch, Post } from "../decorators";
import { requireAuth, validateBody, validateHouseholdHeader } from "../middleware";
import type { IUser } from "../models/user";
import type { HouseholdResult } from "../repositories/household-repository";
import { householdInputSchema, householdMemberInputSchema, householdUpdateSchema, type HouseholdService } from "../services/household-service";
import type { IAuthService, Middleware } from "../types";

export type IHouseholdService = Pick<HouseholdService, "get" | "listMembers" | "create" | "update" | "delete" | "addMember">;

const parseJson = express.json({ limit: "16kb" });

function respond<T>(response: Response, result: HouseholdResult<T>, success: number): void {
  if (result.error) {
    if (result.error === "stale-household") {
      response.status(409).json({ error: "Household changed", code: "HOUSEHOLD_CONTEXT_CHANGED" });
      return;
    }
    const statuses = { forbidden: 403, "not-found": 404, conflict: 409 } as const;
    const messages = { forbidden: "Forbidden", "not-found": "Not found", conflict: "Conflict" } as const;
    response.status(statuses[result.error]).json({ error: messages[result.error] });
  } else if (success === 204) {
    response.status(204).end();
  } else {
    response.status(success).json(result.value);
  }
}

const actorId = (response: Response): string => (response.locals.user as IUser).id;
const expectedId = (response: Response): string | undefined => response.locals.expectedHouseholdId as string | undefined;

@Controller("/api/household")
export class HouseholdController {
  readonly authenticate: Middleware;

  constructor(auth: IAuthService, private readonly households: IHouseholdService) {
    this.authenticate = requireAuth(auth);
  }

  @Get<HouseholdController>("", (c) => [c.authenticate, parseJson])
  async get(_request: Request, response: Response): Promise<void> {
    respond(response, await this.households.get(actorId(response)), 200);
  }

  @Post<HouseholdController>("", (c) => [c.authenticate, parseJson, validateBody(householdInputSchema)])
  async create(_request: Request, response: Response): Promise<void> {
    respond(response, await this.households.create(actorId(response), response.locals.body), 201);
  }

  @Patch<HouseholdController>("", (c) => [c.authenticate, parseJson, validateHouseholdHeader, validateBody(householdUpdateSchema)])
  async update(_request: Request, response: Response): Promise<void> {
    respond(response, await this.households.update(actorId(response), response.locals.body, expectedId(response)), 200);
  }

  @Delete<HouseholdController>("", (c) => [c.authenticate, parseJson, validateHouseholdHeader])
  async remove(_request: Request, response: Response): Promise<void> {
    respond(response, await this.households.delete(actorId(response), expectedId(response)), 204);
  }

  @Get<HouseholdController>("/members", (c) => [c.authenticate, parseJson, validateHouseholdHeader])
  async listMembers(_request: Request, response: Response): Promise<void> {
    respond(response, await this.households.listMembers(actorId(response), expectedId(response)), 200);
  }

  @Post<HouseholdController>("/members", (c) => [c.authenticate, parseJson, validateHouseholdHeader, validateBody(householdMemberInputSchema)])
  async addMember(_request: Request, response: Response): Promise<void> {
    respond(response, await this.households.addMember(actorId(response), response.locals.body, expectedId(response)), 201);
  }
}
