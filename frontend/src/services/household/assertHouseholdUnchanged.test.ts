/**
 * @jest-environment node
 */
import { describe, expect, it } from "@jest/globals";
import { assertHouseholdUnchanged } from "./assertHouseholdUnchanged";
import { HouseholdContextChangedError } from "./errors";

describe("assertHouseholdUnchanged", () => {
  it("throws when a conflict says the household changed", async () => {
    const response = new Response(
      JSON.stringify({ code: "HOUSEHOLD_CONTEXT_CHANGED" }),
      { status: 409 },
    );

    await expect(assertHouseholdUnchanged(response)).rejects.toThrow(
      new HouseholdContextChangedError(),
    );
  });

  it("does not read the body of a non-conflict response", async () => {
    const response = new Response(
      JSON.stringify({ code: "HOUSEHOLD_CONTEXT_CHANGED" }),
      { status: 400 },
    );

    await expect(assertHouseholdUnchanged(response)).resolves.toBeUndefined();
    expect(response.bodyUsed).toBe(false);
  });

  it.each([
    ["another code", JSON.stringify({ code: "USER_CONTEXT_CHANGED" })],
    ["a body that is not JSON", "<html>conflict</html>"],
    ["an empty body", null],
  ])("resolves for a conflict with %s", async (_label, body) => {
    const response = new Response(body, { status: 409 });

    await expect(assertHouseholdUnchanged(response)).resolves.toBeUndefined();
  });
});
