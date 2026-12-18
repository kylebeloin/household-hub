import { z } from "zod";
import {
  householdMemberSchema,
  householdSchema,
  type IHouseholdInput,
  type IHouseholdMemberInput,
  type IHouseholdMemberUpdate,
} from "../../models";
import { HttpStatus } from "../../utils/http";
import { readJson, validate } from "../../utils/validation";
import { fetchWithNetworkError, SessionExpiredError } from "../errors";
import { cache, cached, clearsOfflineCache } from "../offline";
import { householdRequest } from "./householdRequest";
import { householdDataSchema, type IHouseholdData } from "./IHouseholdData";

const householdReadInputSchema = z.tuple([
  z.string().nullable(),
  z.instanceof(AbortSignal).optional(),
]);

@cache("household")
class HouseholdService {
  @cached({
    key: (householdId: string | null) => JSON.stringify(householdId),
    matches: (household: IHouseholdData | null, householdId) =>
      (household?.id ?? null) === householdId,
  })
  @validate([householdReadInputSchema, householdDataSchema.nullable()])
  async getHousehold(
    _householdId: string | null,
    signal?: AbortSignal,
  ): Promise<IHouseholdData | null> {
    const options: RequestInit = {
      signal,
      credentials: "same-origin",
      cache: "no-store",
    };
    const response = await fetchWithNetworkError("/api/household", options);
    if (response.status === HttpStatus.Unauthorized)
      throw new SessionExpiredError("Session expired");
    if (response.status === HttpStatus.NotFound) return null;
    if (response.status !== HttpStatus.Ok)
      throw new Error("Household request failed");
    const household = await readJson(response, householdSchema);

    const membersResponse = await fetchWithNetworkError(
      "/api/household/members",
      {
        ...options,
        headers: { "X-Household-Id": household.id },
      },
    );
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
  async create(input: IHouseholdInput): Promise<void> {
    const response = await householdRequest(
      "/api/household",
      HttpStatus.Created,
      undefined,
      { method: "POST", body: JSON.stringify(input) },
    );
    await readJson(response, householdSchema);
  }

  async update(householdId: string, input: IHouseholdInput): Promise<void> {
    const response = await householdRequest(
      "/api/household",
      HttpStatus.Ok,
      householdId,
      { method: "PATCH", body: JSON.stringify(input) },
    );
    await readJson(response, householdSchema);
  }

  async addMember(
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
  async delete(householdId: string): Promise<void> {
    await householdRequest(
      "/api/household",
      HttpStatus.NoContent,
      householdId,
      {
        method: "DELETE",
      },
    );
  }

  async updateMember(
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

  async resetMemberPassword(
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

  async removeMember(householdId: string, id: string): Promise<void> {
    await householdRequest(
      `/api/household/members/${encodeURIComponent(id)}`,
      HttpStatus.NoContent,
      householdId,
      { method: "DELETE" },
    );
  }
}

export const householdService = new HouseholdService();
