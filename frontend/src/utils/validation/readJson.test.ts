import { describe, expect, it } from "@jest/globals";
import { z, ZodError } from "zod";
import { readJson } from "./readJson";

const schema = z.object({ id: z.number() });

function responseWith(body: unknown): Response {
  return { json: async () => body } as Response;
}

describe("readJson", () => {
  it("resolves a body that matches the schema", async () => {
    await expect(readJson(responseWith({ id: 1 }), schema)).resolves.toEqual({
      id: 1,
    });
  });

  it("rejects with the validation error when the body does not match", async () => {
    await expect(
      readJson(responseWith({ id: "1" }), schema),
    ).rejects.toBeInstanceOf(ZodError);
  });

  it("rejects when the body is not JSON", async () => {
    const response = {
      json: () => Promise.reject(new SyntaxError("Unexpected token")),
    } as Response;

    await expect(readJson(response, schema)).rejects.toBeInstanceOf(
      SyntaxError,
    );
  });
});
