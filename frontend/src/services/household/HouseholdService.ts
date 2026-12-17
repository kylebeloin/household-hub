import { z } from "zod";
import {
  householdMemberSchema,
  householdSchema,
  type IHouseholdInput,
  type IHouseholdMemberInput,
  type IHouseholdMemberUpdate,
} from "../../models";
import { HttpStatus } from "../../utils/http";
import { readJson } from "../../utils/validation";
import { SessionExpiredError } from "../errors";
import { clearsOfflineCache } from "../offline";
import { householdRequest } from "./householdRequest";
import type { IHouseholdData } from "./IHouseholdData";

export class HouseholdService {
  static async getHousehold(
    signal?: AbortSignal,
  ): Promise<IHouseholdData | null> {
    const options: RequestInit = {
      signal,
      credentials: "same-origin",
      cache: "no-store",
    };
    const response = await fetch("/api/household", options);
    if (response.status === HttpStatus.Unauthorized)
      throw new SessionExpiredError("Session expired");
    if (response.status === HttpStatus.NotFound) return null;
    if (response.status !== HttpStatus.Ok)
      throw new Error("Household request failed");
    const household = await readJson(response, householdSchema);

    const membersResponse = await fetch("/api/household/members", {
      ...options,
      headers: { "X-Household-Id": household.id },
    });
    if (membersResponse.status === HttpStatus.Unauthorized)
      throw new SessionExpiredError("Session expired");
    if (membersResponse.status !== HttpStatus.Ok)
      throw new Error("Household members request failed");
    const members = await readJson(
      membersResponse,
      z.array(householdMemberSchema),
    );
    return { ...household, members };
  }

  @clearsOfflineCache
  static async create(input: IHouseholdInput): Promise<void> {
    const response = await householdRequest(
      "/api/household",
      HttpStatus.Created,
      undefined,
      { method: "POST", body: JSON.stringify(input) },
    );
    await readJson(response, householdSchema);
  }

  static async update(
    householdId: string,
    input: IHouseholdInput,
  ): Promise<void> {
    const response = await householdRequest(
      "/api/household",
      HttpStatus.Ok,
      householdId,
      { method: "PATCH", body: JSON.stringify(input) },
    );
    await readJson(response, householdSchema);
  }

  static async addMember(
    householdId: string,
    input: IHouseholdMemberInput,
  ): Promise<void> {
    const response = await householdRequest(
      "/api/household/members",
      HttpStatus.Created,
      householdId,
      { method: "POST", body: JSON.stringify(input) },
    );
    await readJson(response, householdMemberSchema);
  }

  @clearsOfflineCache
  static async delete(householdId: string): Promise<void> {
    await householdRequest(
      "/api/household",
      HttpStatus.NoContent,
      householdId,
      {
        method: "DELETE",
      },
    );
  }

  static async updateMember(
    householdId: string,
    id: string,
    input: IHouseholdMemberUpdate,
  ): Promise<void> {
    await householdRequest(
      `/api/household/members/${encodeURIComponent(id)}`,
      HttpStatus.NoContent,
      householdId,
      {
        method: "PATCH",
        body: JSON.stringify(input),
      },
    );
  }

  static async resetMemberPassword(
    householdId: string,
    id: string,
    password: string,
  ): Promise<void> {
    await householdRequest(
      `/api/household/members/${encodeURIComponent(id)}/password`,
      HttpStatus.NoContent,
      householdId,
      {
        method: "POST",
        body: JSON.stringify({ password }),
      },
    );
  }

  static async removeMember(householdId: string, id: string): Promise<void> {
    await householdRequest(
      `/api/household/members/${encodeURIComponent(id)}`,
      HttpStatus.NoContent,
      householdId,
      { method: "DELETE" },
    );
  }
}
