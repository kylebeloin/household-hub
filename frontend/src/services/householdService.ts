import { z } from "zod";
import {
  householdMemberSchema,
  householdSchema,
  type IHousehold,
  type IHouseholdInput,
  type IHouseholdMember,
  type IHouseholdMemberInput,
} from "../models";
import { HttpStatus } from "../utils/http";
import { zodValidate } from "../utils/validation";

const householdContextChangedSchema = z.object({
  code: z.literal("HOUSEHOLD_CONTEXT_CHANGED"),
});

export interface IHouseholdData {
  household: IHousehold;
  members: IHouseholdMember[];
}

export class HouseholdContextChangedError extends Error {
  constructor() {
    super("Household context changed");
  }
}

async function write(
  path: string,
  method: string,
  status: number,
  body?: object,
  householdId?: string,
): Promise<Response> {
  const response = await fetch(path, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(householdId ? { "X-Household-Id": householdId } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    credentials: "same-origin",
    cache: "no-store",
  });
  if (response.status !== status) {
    if (householdId && response.status === HttpStatus.Conflict) {
      const body: unknown = await response.json().catch(() => null);
      const [, error] = zodValidate(body, householdContextChangedSchema);
      if (!error) throw new HouseholdContextChangedError();
    }
    throw new Error("Household request failed");
  }
  return response;
}

async function validateResponse<T>(
  response: Response,
  schema: z.ZodType<T>,
): Promise<void> {
  const [, error] = zodValidate(await response.json(), schema);
  if (error) throw error;
}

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
    if (response.status === HttpStatus.NotFound) return null;
    if (response.status !== HttpStatus.Ok)
      throw new Error("Household request failed");
    const [household, householdError] = zodValidate(
      await response.json(),
      householdSchema,
    );
    if (householdError) throw householdError;

    const membersResponse = await fetch("/api/household/members", {
      ...options,
      headers: { "X-Household-Id": household.id },
    });
    if (membersResponse.status !== HttpStatus.Ok)
      throw new Error("Household members request failed");
    const [members, membersError] = zodValidate(
      await membersResponse.json(),
      z.array(householdMemberSchema),
    );
    if (membersError) throw membersError;
    return { household, members };
  }

  static async create(input: IHouseholdInput): Promise<void> {
    const response = await write(
      "/api/household",
      "POST",
      HttpStatus.Created,
      input,
    );
    await validateResponse(response, householdSchema);
  }

  static async update(
    householdId: string,
    input: IHouseholdInput,
  ): Promise<void> {
    const response = await write(
      "/api/household",
      "PATCH",
      HttpStatus.Ok,
      input,
      householdId,
    );
    await validateResponse(response, householdSchema);
  }

  static async addMember(
    householdId: string,
    input: IHouseholdMemberInput,
  ): Promise<void> {
    const response = await write(
      "/api/household/members",
      "POST",
      HttpStatus.Created,
      input,
      householdId,
    );
    await validateResponse(response, householdMemberSchema);
  }

  static async delete(householdId: string): Promise<void> {
    await write(
      "/api/household",
      "DELETE",
      HttpStatus.NoContent,
      undefined,
      householdId,
    );
  }
}
